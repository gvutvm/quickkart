package com.quickkart.order.dto;

import java.util.List;

public record CheckoutQuoteResponse(
    Long storeId,
    List<QuoteItemDto> items,
    Long itemSubtotalPaise,
    Long itemDiscountPaise,
    Long couponDiscountPaise,
    Long deliveryFeePaise,
    Long platformFeePaise,
    Long taxPaise,
    Long totalAmountPaise
) {
    public record QuoteItemDto(
        Long productId,
        String sku,
        String name,
        String unit,
        Long unitMrpPaise,
        Long unitSellingPricePaise,
        Integer quantity,
        Long lineTotalPaise,
        Integer availableQuantity,
        boolean inStock
    ) {}
}
