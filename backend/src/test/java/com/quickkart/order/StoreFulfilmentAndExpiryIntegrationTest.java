package com.quickkart.order;

import com.quickkart.auth.StoreManagerPrincipal;
import com.quickkart.common.ApiException;
import com.quickkart.order.dto.CartItemInput;
import com.quickkart.order.dto.DeliveryAddressInput;
import com.quickkart.order.dto.OrderResponse;
import com.quickkart.order.dto.PlaceOrderRequest;
import com.quickkart.order.service.OrderService;
import com.quickkart.order.service.StoreFulfilmentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;

@SpringBootTest
class StoreFulfilmentAndExpiryIntegrationTest {

    @Autowired
    private OrderService orderService;

    @Autowired
    private StoreFulfilmentService fulfilmentService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final StoreManagerPrincipal store1Manager =
        new StoreManagerPrincipal(2L, "+919000000002", "Koramangala Store Manager", 1L, List.of("ROLE_STORE_MANAGER"));
    private final StoreManagerPrincipal store2Manager =
        new StoreManagerPrincipal(3L, "+919000000003", "Indiranagar Store Manager", 2L, List.of("ROLE_STORE_MANAGER"));

    private OrderResponse createTestOrder(Long storeId, Long productId, int qty) {
        return orderService.placeOrder(
            new PlaceOrderRequest(
                storeId,
                null,
                null,
                new DeliveryAddressInput("Test User", "+919876543210", "123 Test St", null, "560034"),
                "SIMULATED_UPI",
                List.of(new CartItemInput(productId, qty))
            ),
            "fulfil-test-" + UUID.randomUUID()
        );
    }

    private void cleanupOrder(Long orderId, Long storeId, Long productId, int restoreOnHandDelta, int restoreReservedDelta) {
        if (orderId != null) {
            jdbcTemplate.update("DELETE FROM order_status_history WHERE order_id = ?", orderId);
            jdbcTemplate.update("DELETE FROM payments WHERE order_id = ?", orderId);
            jdbcTemplate.update("DELETE FROM orders WHERE id = ?", orderId);
            jdbcTemplate.update(
                "UPDATE store_inventory SET on_hand_quantity = on_hand_quantity + ?, reserved_quantity = GREATEST(0, reserved_quantity + ?) WHERE store_id = ? AND product_id = ?",
                restoreOnHandDelta, restoreReservedDelta, storeId, productId
            );
        }
    }

    @Test
    void fullStoreWorkflowAndInvalidTransitionAndCrossStoreIsolation() {
        OrderResponse order = createTestOrder(1L, 2L, 1);
        boolean handedOver = false;
        try {
            // Cross-store manager rejected
            assertThatThrownBy(() -> fulfilmentService.acceptOrder(order.id(), store2Manager))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("CROSS_STORE_ACCESS_DENIED");

            // Invalid transition: cannot pack before picking
            assertThatThrownBy(() -> fulfilmentService.packOrder(order.id(), store1Manager))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("INVALID_STATE_TRANSITION");

            // Valid workflow: PLACED -> ACCEPTED -> PICKING -> pickItem -> READY_FOR_PICKUP -> PICKED_UP
            var accepted = fulfilmentService.acceptOrder(order.id(), store1Manager);
            assertThat(accepted.status()).isEqualTo("ACCEPTED");

            var picking = fulfilmentService.startPicking(order.id(), store1Manager);
            assertThat(picking.status()).isEqualTo("PICKING");

            Long itemId = picking.items().get(0).id();
            var picked = fulfilmentService.pickItem(order.id(), itemId, store1Manager);
            assertThat(picked.items().get(0).isPicked()).isTrue();

            var packed = fulfilmentService.packOrder(order.id(), store1Manager);
            assertThat(packed.status()).isEqualTo("READY_FOR_PICKUP");
            assertThat(packed.pickupToken()).hasSize(4);

            var handed = fulfilmentService.handoverOrder(order.id(), store1Manager, packed.pickupToken());
            assertThat(handed.status()).isEqualTo("PICKED_UP");
            handedOver = true;
        } finally {
            cleanupOrder(order.id(), 1L, 2L, handedOver ? 1 : 0, handedOver ? 0 : -1);
        }
    }

    @Test
    void reservationExpiryReleasesStockOnceAndIsIdempotent() {
        Integer beforeReserved = jdbcTemplate.queryForObject(
            "SELECT reserved_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 2", Integer.class);
        OrderResponse order = createTestOrder(1L, 2L, 2);
        try {
            // Backdate placed_at by 20 minutes
            jdbcTemplate.update("UPDATE orders SET placed_at = NOW() - INTERVAL '20 minutes' WHERE id = ?", order.id());

            int expiredFirst = fulfilmentService.expireStaleReservations();
            assertThat(expiredFirst).isGreaterThanOrEqualTo(1);

            String status = jdbcTemplate.queryForObject("SELECT status FROM orders WHERE id = ?", String.class, order.id());
            assertThat(status).isEqualTo("CANCELLED");

            Integer afterReserved = jdbcTemplate.queryForObject(
                "SELECT reserved_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 2", Integer.class);
            assertThat(afterReserved).isEqualTo(beforeReserved);

            // Repeated execution is idempotent
            int expiredSecond = fulfilmentService.expireStaleReservations();
            assertThat(expiredSecond).isEqualTo(0);
            Integer afterSecondReserved = jdbcTemplate.queryForObject(
                "SELECT reserved_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 2", Integer.class);
            assertThat(afterSecondReserved).isEqualTo(beforeReserved);
        } finally {
            cleanupOrder(order.id(), 1L, 2L, 0, 0);
        }
    }
}
