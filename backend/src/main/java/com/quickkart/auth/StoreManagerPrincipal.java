package com.quickkart.auth;

import java.util.List;

public record StoreManagerPrincipal(
    Long userId,
    String phoneNumber,
    String fullName,
    Long storeId,
    List<String> roles
) {}
