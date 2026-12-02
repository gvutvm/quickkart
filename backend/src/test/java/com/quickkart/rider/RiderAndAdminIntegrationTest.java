package com.quickkart.rider;

import com.quickkart.admin.service.AdminService;
import com.quickkart.auth.StoreManagerPrincipal;
import com.quickkart.common.ApiException;
import com.quickkart.order.dto.CartItemInput;
import com.quickkart.order.dto.DeliveryAddressInput;
import com.quickkart.order.dto.PlaceOrderRequest;
import com.quickkart.order.service.OrderService;
import com.quickkart.order.service.StoreFulfilmentService;
import com.quickkart.rider.service.RiderService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;

@SpringBootTest
class RiderAndAdminIntegrationTest {

    @Autowired
    private RiderService riderService;

    @Autowired
    private AdminService adminService;

    @Autowired
    private OrderService orderService;

    @Autowired
    private StoreFulfilmentService fulfilmentService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void riderAvailabilityLocationAndDeliveryLifecycle() {
        Long riderId = jdbcTemplate.queryForObject(
            "SELECT id FROM users WHERE phone_number = '+919111122222'", Long.class);
        assertThat(riderId).isNotNull();

        var profile = riderService.updateAvailability(riderId, true);
        assertThat(profile.isOnline()).isTrue();

        var updatedLoc = riderService.updateLocation(riderId, new BigDecimal("12.9355000"), new BigDecimal("77.6260000"));
        assertThat(updatedLoc.currentLatitude()).isEqualByComparingTo("12.9355000");

        // Create an order and advance it to READY_FOR_PICKUP
        var order = orderService.placeOrder(
            new PlaceOrderRequest(
                1L, null, null,
                new DeliveryAddressInput("Rider Test", "+919876543210", "123 Test St", null, "560034"),
                "SIMULATED_UPI",
                List.of(new CartItemInput(2L, 1))
            ),
            "rider-test-" + UUID.randomUUID()
        );

        Long assignmentId = null;
        try {
            var storeMgr = new StoreManagerPrincipal(2L, "+919000000002", "Koramangala Store Manager", 1L, List.of("ROLE_STORE_MANAGER"));
            fulfilmentService.acceptOrder(order.id(), storeMgr);
            var picking = fulfilmentService.startPicking(order.id(), storeMgr);
            fulfilmentService.pickItem(order.id(), picking.items().get(0).id(), storeMgr);
            fulfilmentService.packOrder(order.id(), storeMgr);

            assignmentId = jdbcTemplate.queryForObject(
                "INSERT INTO delivery_assignments (order_id, partner_id, status, offer_expires_at) VALUES (?, ?, 'OFFERED', CURRENT_TIMESTAMP + INTERVAL '5 minutes') RETURNING id",
                Long.class, order.id(), riderId
            );

            var accepted = riderService.acceptAssignment(assignmentId, riderId);
            assertThat(accepted.assignmentStatus()).isEqualTo("ACCEPTED");

            var pickedUp = riderService.pickupOrder(assignmentId, riderId);
            assertThat(pickedUp.assignmentId()).isEqualTo(assignmentId);

            riderService.markOutForDelivery(assignmentId, riderId);
            var delivered = riderService.markDelivered(assignmentId, riderId);
            assertThat(delivered.assignmentStatus()).isEqualTo("COMPLETED");
        } finally {
            if (assignmentId != null) {
                jdbcTemplate.update("DELETE FROM delivery_assignments WHERE id = ?", assignmentId);
            }
            jdbcTemplate.update("DELETE FROM order_status_history WHERE order_id = ?", order.id());
            jdbcTemplate.update("DELETE FROM payments WHERE order_id = ?", order.id());
            jdbcTemplate.update("DELETE FROM orders WHERE id = ?", order.id());
            jdbcTemplate.update(
                "UPDATE store_inventory SET reserved_quantity = GREATEST(0, reserved_quantity - 1) WHERE store_id = 1 AND product_id = 2");
        }
    }

    @Test
    void adminOverviewAndOrdersAndUnauthorizedRiderAccess() {
        var overview = adminService.getOverview();
        assertThat(overview.activeStores()).isGreaterThanOrEqualTo(2);
        assertThat(overview.totalRiders()).isGreaterThanOrEqualTo(1);

        var orders = adminService.listOrders(null, 1L);
        assertThat(orders).isNotNull();

        assertThatThrownBy(() -> riderService.updateAvailability(999999L, true))
            .isInstanceOf(ApiException.class)
            .extracting("code")
            .isEqualTo("RIDER_PROFILE_NOT_FOUND");
    }
}
