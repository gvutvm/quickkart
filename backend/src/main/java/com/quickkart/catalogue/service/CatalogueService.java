package com.quickkart.catalogue.service;

import com.quickkart.catalogue.dto.CategoryDto;
import com.quickkart.catalogue.dto.ProductCatalogueDto;
import com.quickkart.catalogue.dto.StoreDto;
import com.quickkart.catalogue.entity.Category;
import com.quickkart.catalogue.entity.Product;
import com.quickkart.catalogue.entity.Store;
import com.quickkart.catalogue.entity.StoreInventory;
import com.quickkart.catalogue.repository.CategoryRepository;
import com.quickkart.catalogue.repository.StoreInventoryRepository;
import com.quickkart.catalogue.repository.StoreRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class CatalogueService {

    private final CategoryRepository categoryRepository;
    private final StoreRepository storeRepository;
    private final StoreInventoryRepository storeInventoryRepository;

    public CatalogueService(
        CategoryRepository categoryRepository,
        StoreRepository storeRepository,
        StoreInventoryRepository storeInventoryRepository
    ) {
        this.categoryRepository = categoryRepository;
        this.storeRepository = storeRepository;
        this.storeInventoryRepository = storeInventoryRepository;
    }

    public List<CategoryDto> listCategories() {
        return categoryRepository.findByIsActiveTrueOrderByDisplayOrderAscNameAsc()
            .stream()
            .map(this::toCategoryDto)
            .toList();
    }

    public List<StoreDto> listActiveStores() {
        return storeRepository.findByStatusOrderByIdAsc("ACTIVE")
            .stream()
            .map(this::toStoreDto)
            .toList();
    }

    public StoreDto findNearestStore(double latitude, double longitude) {
        List<Store> active = storeRepository.findByStatusOrderByIdAsc("ACTIVE");
        if (active.isEmpty()) {
            throw new IllegalStateException("No active dark stores available");
        }
        Store nearest = active.get(0);
        double bestDist = haversineMeters(latitude, longitude,
            nearest.getLatitude().doubleValue(), nearest.getLongitude().doubleValue());
        for (int i = 1; i < active.size(); i++) {
            Store s = active.get(i);
            double d = haversineMeters(latitude, longitude,
                s.getLatitude().doubleValue(), s.getLongitude().doubleValue());
            if (d < bestDist) {
                bestDist = d;
                nearest = s;
            }
        }
        return toStoreDto(nearest);
    }

    private static double haversineMeters(double lat1, double lon1, double lat2, double lon2) {
        double r = 6371000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
            * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    public Page<ProductCatalogueDto> browseProducts(
        Long storeId,
        Integer categoryId,
        String search,
        int page,
        int size
    ) {
        String normalizedSearch = (search == null || search.isBlank()) ? "" : search.trim();
        int clampedSize = Math.min(Math.max(size, 1), 100);
        int clampedPage = Math.max(page, 0);

        return storeInventoryRepository.findStoreCatalogue(
            storeId,
            categoryId,
            normalizedSearch,
            PageRequest.of(clampedPage, clampedSize)
        ).map(this::toProductCatalogueDto);
    }

    private CategoryDto toCategoryDto(Category c) {
        return new CategoryDto(
            c.getId(),
            c.getName(),
            c.getSlug(),
            c.getParentId(),
            c.getImageUrl(),
            c.getDisplayOrder()
        );
    }

    private StoreDto toStoreDto(Store s) {
        return new StoreDto(
            s.getId(),
            s.getName(),
            s.getCode(),
            s.getAddressLine(),
            s.getCity(),
            s.getPincode(),
            s.getLatitude(),
            s.getLongitude(),
            s.getServiceRadiusMeters(),
            s.getStatus()
        );
    }

    private ProductCatalogueDto toProductCatalogueDto(StoreInventory si) {
        Product p = si.getProduct();
        Category c = p.getCategory();
        int available = si.getAvailableQuantity();
        return new ProductCatalogueDto(
            p.getId(),
            p.getSku(),
            p.getName(),
            p.getDescription(),
            c.getId(),
            c.getName(),
            p.getImageUrl(),
            p.getUnit(),
            p.getMrpPaise(),
            p.getSellingPricePaise(),
            p.getTaxRatePercent(),
            available,
            available > 0
        );
    }
}
