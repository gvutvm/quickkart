package com.quickkart.catalogue.repository;

import com.quickkart.catalogue.entity.Store;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StoreRepository extends JpaRepository<Store, Long> {
    List<Store> findByStatusOrderByIdAsc(String status);
}
