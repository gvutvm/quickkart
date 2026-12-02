package com.quickkart.catalogue.controller;

import com.quickkart.catalogue.dto.StoreDto;
import com.quickkart.catalogue.service.CatalogueService;
import com.quickkart.common.ApiResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class StoreController {

    private final CatalogueService catalogueService;

    public StoreController(CatalogueService catalogueService) {
        this.catalogueService = catalogueService;
    }

    @GetMapping("/stores")
    public ApiResponse<List<StoreDto>> listActiveStores() {
        return ApiResponse.ok(catalogueService.listActiveStores(), "Active stores fetched successfully");
    }

    @GetMapping("/serviceability")
    public ApiResponse<StoreDto> resolveNearestStore(
        @RequestParam double latitude,
        @RequestParam double longitude
    ) {
        return ApiResponse.ok(catalogueService.findNearestStore(latitude, longitude), "Nearest dark store assigned");
    }
}
