package com.quickkart.order.dto;

import java.time.OffsetDateTime;
import java.util.List;

public record OrderResponse(
    Long id,
    String orderNumber,
    String status,
    Long storeId,
    String storeName,
    String deliveryRecipientName,
    String deliveryRecipientPhone,
    String deliveryAddressLine,
    String deliveryPincode,
    Long itemSubtotalPaise,
    Long itemDiscountPaise,
    Long deliveryFeePaise,
    Long platformFeePaise,
    Long taxPaise,
    Long totalAmountPaise,
    String paymentMethod,
    String paymentStatus,
    OffsetDateTime placedAt,
    OffsetDateTime reservationExpiresAt,
    String deliveryOtp,
    List<OrderItemDto> items
) {
    public record OrderItemDto(
        Long productId,
        String sku,
        String productName,
        String unit,
        Long unitMrpPaise,
        Long unitSellingPricePaise,
        Integer quantity,
        Long lineTotalPaise
    ) {}
}
