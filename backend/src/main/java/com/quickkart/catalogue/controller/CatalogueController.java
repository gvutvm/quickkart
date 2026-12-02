package com.quickkart.catalogue.controller;

import com.quickkart.catalogue.dto.CategoryDto;
import com.quickkart.catalogue.dto.ProductCatalogueDto;
import com.quickkart.catalogue.service.CatalogueService;
import com.quickkart.common.ApiResponse;
import com.quickkart.common.PagedResponse;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/catalogue")
public class CatalogueController {

    private final CatalogueService catalogueService;

    public CatalogueController(CatalogueService catalogueService) {
        this.catalogueService = catalogueService;
    }

    @GetMapping("/categories")
    public ApiResponse<List<CategoryDto>> listCategories() {
        return ApiResponse.ok(catalogueService.listCategories(), "Categories fetched successfully");
    }

    @GetMapping("/products")
    public PagedResponse<ProductCatalogueDto> browseProducts(
        @RequestParam(defaultValue = "1") Long storeId,
        @RequestParam(required = false) Integer categoryId,
        @RequestParam(required = false) String search,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return PagedResponse.of(catalogueService.browseProducts(storeId, categoryId, search, page, size));
    }
}
