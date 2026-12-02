package com.quickkart.order.repository;

import com.quickkart.order.entity.Order;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {

    @EntityGraph(attributePaths = "items")
    Optional<Order> findByIdempotencyKey(String idempotencyKey);

    @EntityGraph(attributePaths = "items")
    Optional<Order> findWithItemsById(Long id);

    @EntityGraph(attributePaths = "items")
    List<Order> findByStoreIdOrderByPlacedAtDesc(Long storeId);

    @EntityGraph(attributePaths = "items")
    List<Order> findByStoreIdAndStatusOrderByPlacedAtDesc(Long storeId, String status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findForUpdateById(@Param("id") Long id);

    @Query("SELECT o.id FROM Order o WHERE o.status = 'PLACED' AND o.placedAt < :cutoff")
    List<Long> findExpiredPlacedOrderIds(@Param("cutoff") OffsetDateTime cutoff);
}
