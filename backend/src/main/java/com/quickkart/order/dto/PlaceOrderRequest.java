package com.quickkart.order.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record PlaceOrderRequest(
    @NotNull(message = "storeId is required") Long storeId,
    Long customerId,
    Long addressId,
    @Valid DeliveryAddressInput deliveryAddress,
    @NotBlank(message = "paymentMethod is required") String paymentMethod,
    String couponCode,
    @NotEmpty(message = "items must not be empty") @Valid List<CartItemInput> items
) {}
