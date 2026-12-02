package com.quickkart.catalogue.repository;

import com.quickkart.catalogue.entity.StoreInventory;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StoreInventoryRepository extends JpaRepository<StoreInventory, Long> {

    @Query("""
        SELECT si FROM StoreInventory si
        JOIN FETCH si.product p
        WHERE si.store.id = :storeId
          AND p.id IN :productIds
        ORDER BY p.id ASC
        """)
    List<StoreInventory> findAllByStoreAndProductIdsOrderByProductIdAsc(
        @Param("storeId") Long storeId,
        @Param("productIds") List<Long> productIds
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT si FROM StoreInventory si
        JOIN FETCH si.product p
        WHERE si.store.id = :storeId
          AND p.id IN :productIds
        ORDER BY p.id ASC
        """)
    List<StoreInventory> findAllForUpdateByStoreAndProductIdsOrderByProductIdAsc(
        @Param("storeId") Long storeId,
        @Param("productIds") List<Long> productIds
    );

    @Query(
        value = """
            SELECT si FROM StoreInventory si
            JOIN FETCH si.product p
            JOIN FETCH p.category c
            WHERE si.store.id = :storeId
              AND p.isActive = true
              AND c.isActive = true
              AND (:categoryId IS NULL OR c.id = :categoryId)
              AND (:search IS NULL OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(p.sku) LIKE LOWER(CONCAT('%', :search, '%')))
            ORDER BY p.id ASC
            """,
        countQuery = """
            SELECT COUNT(si) FROM StoreInventory si
            JOIN si.product p
            JOIN p.category c
            WHERE si.store.id = :storeId
              AND p.isActive = true
              AND c.isActive = true
              AND (:categoryId IS NULL OR c.id = :categoryId)
              AND (:search IS NULL OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(p.sku) LIKE LOWER(CONCAT('%', :search, '%')))
            """
    )
    Page<StoreInventory> findStoreCatalogue(
        @Param("storeId") Long storeId,
        @Param("categoryId") Integer categoryId,
        @Param("search") String search,
        Pageable pageable
    );
}
