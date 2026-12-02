package com.quickkart.catalogue.dto;

import java.math.BigDecimal;

public record ProductCatalogueDto(
    Long id,
    String sku,
    String name,
    String description,
    Integer categoryId,
    String categoryName,
    String imageUrl,
    String unit,
    Long mrpPaise,
    Long sellingPricePaise,
    BigDecimal taxRatePercent,
    Integer availableQuantity,
    boolean inStock
) {}
