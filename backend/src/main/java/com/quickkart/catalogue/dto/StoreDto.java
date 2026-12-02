package com.quickkart.catalogue.dto;

import java.math.BigDecimal;

public record StoreDto(
    Long id,
    String name,
    String code,
    String addressLine,
    String city,
    String pincode,
    BigDecimal latitude,
    BigDecimal longitude,
    Integer serviceRadiusMeters,
    String status
) {}
