package com.quickkart.rider.repository;

import com.quickkart.rider.entity.DeliveryAssignment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DeliveryAssignmentRepository extends JpaRepository<DeliveryAssignment, Long> {
    List<DeliveryAssignment> findByPartnerIdAndStatusInOrderByOfferedAtDesc(Long partnerId, List<String> statuses);
}
