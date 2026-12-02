package com.quickkart.common;

import org.springframework.data.domain.Page;

import java.util.List;

public record PagedResponse<T>(
    boolean success,
    List<T> data,
    PaginationMeta pagination
) {
    public record PaginationMeta(
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean isLast
    ) {}

    public static <T> PagedResponse<T> of(Page<T> page) {
        return new PagedResponse<>(
            true,
            page.getContent(),
            new PaginationMeta(
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.isLast()
            )
        );
    }
}
