package com.quickkart.order;

import com.quickkart.common.ApiException;
import com.quickkart.order.dto.CartItemInput;
import com.quickkart.order.dto.DeliveryAddressInput;
import com.quickkart.order.dto.OrderResponse;
import com.quickkart.order.dto.PlaceOrderRequest;
import com.quickkart.order.service.OrderService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.*;

@SpringBootTest
class OrderServiceIntegrationTest {

    @Autowired
    private OrderService orderService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private PlaceOrderRequest buildRequest(Long storeId, Long productId, int qty) {
        return new PlaceOrderRequest(
            storeId,
            null,
            null,
            new DeliveryAddressInput("Test User", "+919876543210", "123 Test St, Bengaluru", "Near Park", "560034"),
            "SIMULATED_UPI",
            List.of(new CartItemInput(productId, qty))
        );
    }

    private void cleanupOrder(Long orderId, Long storeId, Long productId, int qty) {
        if (orderId != null) {
            jdbcTemplate.update("DELETE FROM payments WHERE order_id = ?", orderId);
            jdbcTemplate.update("DELETE FROM orders WHERE id = ?", orderId);
            jdbcTemplate.update(
                "UPDATE store_inventory SET reserved_quantity = GREATEST(0, reserved_quantity - ?) WHERE store_id = ? AND product_id = ?",
                qty, storeId, productId
            );
        }
    }

    @Test
    void successfulCheckoutReservesStockAndPersistsOrder() {
        Integer beforeReserved = jdbcTemplate.queryForObject(
            "SELECT reserved_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 2", Integer.class);
        String idempotencyKey = "test-idem-" + UUID.randomUUID();
        OrderResponse response = null;
        try {
            response = orderService.placeOrder(buildRequest(1L, 2L, 2), idempotencyKey);
            assertThat(response.id()).isNotNull();
            assertThat(response.status()).isEqualTo("PLACED");
            assertThat(response.paymentStatus()).isEqualTo("SUCCESS");
            assertThat(response.reservationExpiresAt()).isEqualTo(response.placedAt().plusMinutes(15));
            assertThat(response.items()).hasSize(1);

            Integer afterReserved = jdbcTemplate.queryForObject(
                "SELECT reserved_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 2", Integer.class);
            assertThat(afterReserved).isEqualTo(beforeReserved + 2);

            // Duplicate idempotency key returns same order without reserving again
            OrderResponse duplicate = orderService.placeOrder(buildRequest(1L, 2L, 2), idempotencyKey);
            assertThat(duplicate.id()).isEqualTo(response.id());
            Integer afterDupReserved = jdbcTemplate.queryForObject(
                "SELECT reserved_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 2", Integer.class);
            assertThat(afterDupReserved).isEqualTo(beforeReserved + 2);
        } finally {
            cleanupOrder(response != null ? response.id() : null, 1L, 2L, 2);
        }
    }

    @Test
    void insufficientStockRejectsAndRollsBack() {
        Integer beforeReserved = jdbcTemplate.queryForObject(
            "SELECT reserved_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 2", Integer.class);
        Long countBefore = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM orders", Long.class);

        assertThatThrownBy(() -> orderService.placeOrder(buildRequest(1L, 2L, 99999), "test-insuff-" + UUID.randomUUID()))
            .isInstanceOf(ApiException.class)
            .extracting("code")
            .isEqualTo("INSUFFICIENT_STOCK");

        Integer afterReserved = jdbcTemplate.queryForObject(
            "SELECT reserved_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 2", Integer.class);
        Long countAfter = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM orders", Long.class);
        assertThat(afterReserved).isEqualTo(beforeReserved);
        assertThat(countAfter).isEqualTo(countBefore);
    }

    @Test
    void invalidStoreOrProductRejected() {
        assertThatThrownBy(() -> orderService.placeOrder(buildRequest(9999L, 2L, 1), null))
            .isInstanceOf(ApiException.class)
            .extracting("code")
            .isEqualTo("STORE_NOT_FOUND");

        assertThatThrownBy(() -> orderService.placeOrder(buildRequest(1L, 9999L, 1), null))
            .isInstanceOf(ApiException.class)
            .extracting("code")
            .isEqualTo("PRODUCT_NOT_IN_STORE");
    }

    @Test
    void concurrentOrdersCompetingForLastUnitNeverOversell() throws Exception {
        // Set product 3 in store 1 to have exactly 1 available unit temporarily
        Integer origOnHand = jdbcTemplate.queryForObject(
            "SELECT on_hand_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 3", Integer.class);
        Integer origReserved = jdbcTemplate.queryForObject(
            "SELECT reserved_quantity FROM store_inventory WHERE store_id = 1 AND product_id = 3", Integer.class);
        jdbcTemplate.update("UPDATE store_inventory SET on_hand_quantity = 1, reserved_quantity = 0 WHERE store_id = 1 AND product_id = 3");

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch startLatch = new CountDownLatch(1);
        AtomicInteger successes = new AtomicInteger();
        AtomicInteger stockFailures = new AtomicInteger();
        List<Long> createdOrderIds = new CopyOnWriteArrayList<>();

        try {
            Callable<Void> task = () -> {
                startLatch.await();
                try {
                    OrderResponse res = orderService.placeOrder(buildRequest(1L, 3L, 1), "conc-" + UUID.randomUUID());
                    createdOrderIds.add(res.id());
                    successes.incrementAndGet();
                } catch (ApiException ex) {
                    if ("INSUFFICIENT_STOCK".equals(ex.getCode())) {
                        stockFailures.incrementAndGet();
                    }
                }
                return null;
            };

            Future<Void> f1 = pool.submit(task);
            Future<Void> f2 = pool.submit(task);
            startLatch.countDown();
            f1.get(10, TimeUnit.SECONDS);
            f2.get(10, TimeUnit.SECONDS);

            assertThat(successes.get()).isEqualTo(1);
            assertThat(stockFailures.get()).isEqualTo(1);
        } finally {
            pool.shutdownNow();
            for (Long id : createdOrderIds) {
                jdbcTemplate.update("DELETE FROM payments WHERE order_id = ?", id);
                jdbcTemplate.update("DELETE FROM orders WHERE id = ?", id);
            }
            jdbcTemplate.update(
                "UPDATE store_inventory SET on_hand_quantity = ?, reserved_quantity = ? WHERE store_id = 1 AND product_id = 3",
                origOnHand, origReserved
            );
        }
    }
}
