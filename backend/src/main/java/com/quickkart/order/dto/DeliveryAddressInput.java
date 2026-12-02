package com.quickkart.order.dto;

import jakarta.validation.constraints.NotBlank;

public record DeliveryAddressInput(
    @NotBlank(message = "recipientName is required") String recipientName,
    @NotBlank(message = "recipientPhone is required") String recipientPhone,
    @NotBlank(message = "addressLine is required") String addressLine,
    String landmark,
    @NotBlank(message = "pincode is required") String pincode
) {}
