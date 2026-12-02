package com.quickkart.catalogue.dto;

public record CategoryDto(
    Integer id,
    String name,
    String slug,
    Integer parentId,
    String imageUrl,
    Integer displayOrder
) {}
