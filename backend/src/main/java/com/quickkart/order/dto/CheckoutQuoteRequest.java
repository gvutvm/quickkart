package com.quickkart.order.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record CheckoutQuoteRequest(
    @NotNull(message = "storeId is required") Long storeId,
    String couponCode,
    @NotEmpty(message = "items must not be empty") @Valid List<CartItemInput> items
) {}
