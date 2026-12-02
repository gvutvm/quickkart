package com.quickkart.order.dto;

public record AddressDto(
    Long id,
    String label,
    String recipientName,
    String recipientPhone,
    String flatHouseNo,
    String buildingStreet,
    String landmark,
    String city,
    String state,
    String pincode,
    boolean isDefault
) {}
