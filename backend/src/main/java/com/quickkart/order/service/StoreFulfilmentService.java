package com.quickkart.order.service;

import com.quickkart.auth.StoreManagerPrincipal;
import com.quickkart.catalogue.entity.StoreInventory;
import com.quickkart.catalogue.repository.StoreInventoryRepository;
import com.quickkart.common.ApiException;
import com.quickkart.order.entity.Order;
import com.quickkart.order.entity.OrderItem;
import com.quickkart.order.entity.OrderStatusHistory;
import com.quickkart.order.entity.Payment;
import com.quickkart.order.repository.OrderRepository;
import com.quickkart.order.repository.OrderStatusHistoryRepository;
import com.quickkart.order.repository.PaymentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class StoreFulfilmentService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String TOKEN_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    public record StoreOverviewDto(
        long placedCount,
        long acceptedCount,
        long pickingCount,
        long readyForPickupCount
    ) {}

    public record StoreOrderItemDto(
        Long id,
        Long productId,
        String sku,
        String productName,
        String unit,
        Integer quantity,
        Long unitSellingPricePaise,
        boolean isPicked
    ) {}

    public record StoreOrderDto(
        Long id,
        String orderNumber,
        String status,
        Long storeId,
        String deliveryRecipientName,
        String deliveryRecipientPhone,
        String deliveryAddressLine,
        String deliveryPincode,
        Long totalAmountPaise,
        String pickupToken,
        OffsetDateTime placedAt,
        OffsetDateTime acceptedAt,
        OffsetDateTime packedAt,
        OffsetDateTime pickedUpAt,
        List<StoreOrderItemDto> items
    ) {}

    public record StoreInventoryItemDto(
        Long productId,
        String sku,
        String name,
        String unit,
        Integer onHandQuantity,
        Integer reservedQuantity,
        Integer availableQuantity,
        Integer reorderThreshold,
        boolean lowStock
    ) {}

    private final OrderRepository orderRepository;
    private final StoreInventoryRepository storeInventoryRepository;
    private final PaymentRepository paymentRepository;
    private final OrderStatusHistoryRepository historyRepository;
    private final JdbcTemplate jdbcTemplate;

    public StoreFulfilmentService(
        OrderRepository orderRepository,
        StoreInventoryRepository storeInventoryRepository,
        PaymentRepository paymentRepository,
        OrderStatusHistoryRepository historyRepository,
        JdbcTemplate jdbcTemplate
    ) {
        this.orderRepository = orderRepository;
        this.storeInventoryRepository = storeInventoryRepository;
        this.paymentRepository = paymentRepository;
        this.historyRepository = historyRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public StoreOverviewDto getOverview(Long storeId) {
        List<Order> orders = orderRepository.findByStoreIdOrderByPlacedAtDesc(storeId);
        long placed = orders.stream().filter(o -> "PLACED".equals(o.getStatus())).count();
        long accepted = orders.stream().filter(o -> "ACCEPTED".equals(o.getStatus())).count();
        long picking = orders.stream().filter(o -> "PICKING".equals(o.getStatus())).count();
        long ready = orders.stream().filter(o -> "READY_FOR_PICKUP".equals(o.getStatus())).count();
        return new StoreOverviewDto(placed, accepted, picking, ready);
    }

    @Transactional(readOnly = true)
    public List<StoreOrderDto> listOrders(Long storeId, String status) {
        List<Order> orders = (status == null || status.isBlank())
            ? orderRepository.findByStoreIdOrderByPlacedAtDesc(storeId)
            : orderRepository.findByStoreIdAndStatusOrderByPlacedAtDesc(storeId, status.trim().toUpperCase());
        return orders.stream().map(this::toStoreOrderDto).toList();
    }

    @Transactional(readOnly = true)
    public List<StoreInventoryItemDto> listInventory(Long storeId) {
        return jdbcTemplate.query(
            """
            SELECT p.id, p.sku, p.name, p.unit, si.on_hand_quantity, si.reserved_quantity, si.reorder_threshold
            FROM store_inventory si
            JOIN products p ON p.id = si.product_id
            WHERE si.store_id = ?
            ORDER BY p.id ASC
            """,
            (rs, rowNum) -> {
                int onHand = rs.getInt("on_hand_quantity");
                int reserved = rs.getInt("reserved_quantity");
                int available = Math.max(0, onHand - reserved);
                int threshold = rs.getInt("reorder_threshold");
                return new StoreInventoryItemDto(
                    rs.getLong("id"),
                    rs.getString("sku"),
                    rs.getString("name"),
                    rs.getString("unit"),
                    onHand,
                    reserved,
                    available,
                    threshold,
                    available <= threshold
                );
            },
            storeId
        );
    }

    @Transactional
    public void sendLowStockAlert(Long storeId, Long actorId, Long productId, String productName, int availableQuantity) {
        String details = String.format("Store #%d low stock alert: %s (Product #%d) has %d units left",
            storeId, productName != null ? productName : "Product", productId, availableQuantity);
        jdbcTemplate.update(
            "INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, safe_metadata) VALUES (?, 'LOW_STOCK_ALERT', 'STORE_INVENTORY', ?, ?::jsonb)",
            actorId, String.valueOf(storeId), "{\"message\":\"" + details.replace("\"", "'") + "\"}"
        );
    }

    @Transactional
    public void adjustInventory(Long storeId, Long productId, int delta) {
        int updated = jdbcTemplate.update(
            "UPDATE store_inventory SET on_hand_quantity = GREATEST(reserved_quantity, on_hand_quantity + ?), updated_at = CURRENT_TIMESTAMP WHERE store_id = ? AND product_id = ?",
            delta, storeId, productId
        );
        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "INVENTORY_NOT_FOUND", "Inventory not found");
        }
    }

    @Transactional
    public StoreOrderDto acceptOrder(Long orderId, StoreManagerPrincipal actor) {
        Order order = lockAndVerifyStoreOwnership(orderId, actor);
        requireStatus(order, "PLACED", "ACCEPTED");
        order.setStatus("ACCEPTED");
        order.setAcceptedAt(OffsetDateTime.now());
        historyRepository.save(new OrderStatusHistory(order.getId(), "PLACED", "ACCEPTED", actor.userId(), "ROLE_STORE_MANAGER", "Order accepted by store"));
        return toStoreOrderDto(orderRepository.save(order));
    }

    @Transactional
    public StoreOrderDto rejectOrder(Long orderId, StoreManagerPrincipal actor, String reason) {
        Order order = lockAndVerifyStoreOwnership(orderId, actor);
        requireStatus(order, "PLACED", "REJECTED");
        order.setStatus("REJECTED");
        order.setCancelledAt(OffsetDateTime.now());
        order.setCancellationReason(reason != null && !reason.isBlank() ? reason.trim() : "Rejected by store manager");

        releaseReservedInventory(order);
        paymentRepository.findByOrderId(order.getId()).ifPresent(p -> {
            if ("SUCCESS".equals(p.getStatus())) {
                p.setStatus("REFUNDED");
                paymentRepository.save(p);
            } else if ("PENDING".equals(p.getStatus())) {
                p.setStatus("FAILED");
                paymentRepository.save(p);
            }
        });
        historyRepository.save(new OrderStatusHistory(order.getId(), "PLACED", "REJECTED", actor.userId(), "ROLE_STORE_MANAGER", order.getCancellationReason()));
        return toStoreOrderDto(orderRepository.save(order));
    }

    @Transactional
    public StoreOrderDto startPicking(Long orderId, StoreManagerPrincipal actor) {
        Order order = lockAndVerifyStoreOwnership(orderId, actor);
        requireStatus(order, "ACCEPTED", "PICKING");
        order.setStatus("PICKING");
        historyRepository.save(new OrderStatusHistory(order.getId(), "ACCEPTED", "PICKING", actor.userId(), "ROLE_STORE_MANAGER", "Picking started"));
        return toStoreOrderDto(orderRepository.save(order));
    }

    @Transactional
    public StoreOrderDto pickItem(Long orderId, Long itemId, StoreManagerPrincipal actor) {
        Order order = lockAndVerifyStoreOwnership(orderId, actor);
        requireStatus(order, "PICKING", "PICK_ITEM");
        OrderItem item = order.getItems().stream()
            .filter(i -> i.getId().equals(itemId))
            .findFirst()
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_ITEM_NOT_FOUND", "Order item not found: " + itemId));
        item.setIsPicked(true);
        item.setPickedAt(OffsetDateTime.now());
        return toStoreOrderDto(orderRepository.save(order));
    }

    @Transactional
    public StoreOrderDto packOrder(Long orderId, StoreManagerPrincipal actor) {
        Order order = lockAndVerifyStoreOwnership(orderId, actor);
        requireStatus(order, "PICKING", "READY_FOR_PICKUP");
        boolean allPicked = order.getItems().stream().allMatch(i -> Boolean.TRUE.equals(i.getIsPicked()));
        if (!allPicked) {
            throw new ApiException(HttpStatus.CONFLICT, "ITEMS_NOT_PICKED", "All order items must be picked before packing");
        }
        order.setStatus("READY_FOR_PICKUP");
        order.setPackedAt(OffsetDateTime.now());
        order.setPickupToken(generatePickupToken());
        historyRepository.save(new OrderStatusHistory(order.getId(), "PICKING", "READY_FOR_PICKUP", actor.userId(), "ROLE_STORE_MANAGER", "Order packed and ready for pickup"));
        Order saved = orderRepository.save(order);
        offerToAvailableRider(saved.getId());
        return toStoreOrderDto(saved);
    }

    private void offerToAvailableRider(Long orderId) {
        List<Long> riderIds = jdbcTemplate.queryForList(
            """
            SELECT user_id FROM delivery_partner_profiles
            WHERE is_online = TRUE AND is_busy = FALSE AND verification_status = 'VERIFIED'
            ORDER BY last_location_time DESC NULLS LAST, user_id ASC
            LIMIT 1
            """,
            Long.class
        );
        if (!riderIds.isEmpty()) {
            jdbcTemplate.update(
                """
                INSERT INTO delivery_assignments (order_id, partner_id, status, offer_expires_at)
                VALUES (?, ?, 'OFFERED', CURRENT_TIMESTAMP + INTERVAL '5 minutes')
                """,
                orderId, riderIds.get(0)
            );
        }
    }

    @Transactional
    public StoreOrderDto handoverOrder(Long orderId, StoreManagerPrincipal actor, String pickupToken) {
        Order order = lockAndVerifyStoreOwnership(orderId, actor);
        requireStatus(order, "READY_FOR_PICKUP", "PICKED_UP");
        if (pickupToken == null || !pickupToken.trim().equalsIgnoreCase(order.getPickupToken())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PICKUP_TOKEN", "Invalid pickup token");
        }
        deductInventoryOnHand(order);
        order.setStatus("PICKED_UP");
        order.setPickedUpAt(OffsetDateTime.now());
        historyRepository.save(new OrderStatusHistory(order.getId(), "READY_FOR_PICKUP", "PICKED_UP", actor.userId(), "ROLE_STORE_MANAGER", "Handed over to delivery partner"));
        return toStoreOrderDto(orderRepository.save(order));
    }

    @Transactional
    public int expireStaleReservations() {
        OffsetDateTime cutoff = OffsetDateTime.now().minusMinutes(15);
        List<Long> expiredIds = orderRepository.findExpiredPlacedOrderIds(cutoff);
        int expiredCount = 0;
        for (Long orderId : expiredIds) {
            Optional<Order> lockedOpt = orderRepository.findForUpdateById(orderId);
            if (lockedOpt.isEmpty()) continue;
            Order order = lockedOpt.get();
            if (!"PLACED".equals(order.getStatus())) {
                continue;
            }
            order.setStatus("CANCELLED");
            order.setCancelledAt(OffsetDateTime.now());
            order.setCancellationReason("15-minute reservation TTL expired");
            releaseReservedInventory(order);
            paymentRepository.findByOrderId(order.getId()).ifPresent(p -> {
                if ("SUCCESS".equals(p.getStatus())) {
                    p.setStatus("REFUNDED");
                } else if ("PENDING".equals(p.getStatus())) {
                    p.setStatus("FAILED");
                }
                paymentRepository.save(p);
            });
            orderRepository.save(order);
            historyRepository.save(new OrderStatusHistory(order.getId(), "PLACED", "CANCELLED", null, "SYSTEM_REAPER", "15-minute reservation TTL expired"));
            expiredCount++;
        }
        return expiredCount;
    }

    private Order lockAndVerifyStoreOwnership(Long orderId, StoreManagerPrincipal actor) {
        if (actor.storeId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_STORE_ASSIGNED", "Store manager has no assigned store");
        }
        Order order = orderRepository.findForUpdateById(orderId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Order not found: " + orderId));
        if (!order.getStoreId().equals(actor.storeId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_STORE_ACCESS_DENIED", "Order belongs to another store");
        }
        return order;
    }

    private void requireStatus(Order order, String expectedStatus, String targetAction) {
        if (!expectedStatus.equals(order.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION",
                "Cannot transition order from " + order.getStatus() + " to " + targetAction);
        }
    }

    private void releaseReservedInventory(Order order) {
        List<Long> productIds = order.getItems().stream()
            .map(OrderItem::getProductId)
            .distinct()
            .sorted()
            .toList();
        if (productIds.isEmpty()) return;

        List<StoreInventory> inventories = storeInventoryRepository
            .findAllForUpdateByStoreAndProductIdsOrderByProductIdAsc(order.getStoreId(), productIds);
        Map<Long, StoreInventory> byProduct = new HashMap<>();
        for (StoreInventory si : inventories) {
            byProduct.put(si.getProduct().getId(), si);
        }
        for (OrderItem item : order.getItems()) {
            StoreInventory si = byProduct.get(item.getProductId());
            if (si != null) {
                int toRelease = Math.min(si.getReservedQuantity(), item.getQuantity());
                jdbcTemplate.update(
                    "UPDATE store_inventory SET reserved_quantity = reserved_quantity - ? WHERE id = ?",
                    toRelease, si.getId()
                );
            }
        }
    }

    private void deductInventoryOnHand(Order order) {
        List<Long> productIds = order.getItems().stream()
            .map(OrderItem::getProductId)
            .distinct()
            .sorted()
            .toList();
        if (productIds.isEmpty()) return;

        List<StoreInventory> inventories = storeInventoryRepository
            .findAllForUpdateByStoreAndProductIdsOrderByProductIdAsc(order.getStoreId(), productIds);
        Map<Long, StoreInventory> byProduct = new HashMap<>();
        for (StoreInventory si : inventories) {
            byProduct.put(si.getProduct().getId(), si);
        }
        for (OrderItem item : order.getItems()) {
            StoreInventory si = byProduct.get(item.getProductId());
            if (si != null) {
                jdbcTemplate.update(
                    "UPDATE store_inventory SET on_hand_quantity = on_hand_quantity - ?, reserved_quantity = reserved_quantity - ? WHERE id = ?",
                    item.getQuantity(), item.getQuantity(), si.getId()
                );
            }
        }
    }

    private String generatePickupToken() {
        StringBuilder sb = new StringBuilder(4);
        for (int i = 0; i < 4; i++) {
            sb.append(TOKEN_CHARS.charAt(RANDOM.nextInt(TOKEN_CHARS.length())));
        }
        return sb.toString();
    }

    private StoreOrderDto toStoreOrderDto(Order order) {
        List<StoreOrderItemDto> items = order.getItems().stream()
            .map(i -> new StoreOrderItemDto(
                i.getId(), i.getProductId(), i.getSkuSnapshot(), i.getProductNameSnapshot(),
                i.getUnitSnapshot(), i.getQuantity(), i.getUnitSellingPricePaise(),
                Boolean.TRUE.equals(i.getIsPicked())
            ))
            .toList();
        return new StoreOrderDto(
            order.getId(), order.getOrderNumber(), order.getStatus(), order.getStoreId(),
            order.getDeliveryRecipientName(), order.getDeliveryRecipientPhone(),
            order.getDeliveryAddressLine(), order.getDeliveryPincode(),
            order.getTotalAmountPaise(), order.getPickupToken(),
            order.getPlacedAt(), order.getAcceptedAt(), order.getPackedAt(), order.getPickedUpAt(),
            items
        );
    }
}
