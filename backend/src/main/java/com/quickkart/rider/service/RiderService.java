package com.quickkart.rider.service;

import com.quickkart.common.ApiException;
import com.quickkart.order.entity.Order;
import com.quickkart.order.entity.OrderStatusHistory;
import com.quickkart.order.repository.OrderRepository;
import com.quickkart.order.repository.OrderStatusHistoryRepository;
import com.quickkart.rider.entity.DeliveryAssignment;
import com.quickkart.rider.entity.DeliveryPartnerProfile;
import com.quickkart.rider.repository.DeliveryAssignmentRepository;
import com.quickkart.rider.repository.DeliveryPartnerProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

@Service
public class RiderService {

    public record RiderProfileDto(
        Long userId,
        String vehicleType,
        String vehicleNumber,
        boolean isOnline,
        boolean isBusy,
        BigDecimal currentLatitude,
        BigDecimal currentLongitude,
        OffsetDateTime lastLocationTime
    ) {}

    public record RiderAssignmentDto(
        Long assignmentId,
        Long orderId,
        String orderNumber,
        String orderStatus,
        String assignmentStatus,
        Long storeId,
        String deliveryRecipientName,
        String deliveryAddressLine,
        String deliveryPincode,
        Long payoutPaise,
        OffsetDateTime offeredAt
    ) {}

    public record RiderEarningItemDto(
        Long assignmentId,
        Long orderId,
        String orderNumber,
        Long payoutPaise,
        OffsetDateTime completedAt
    ) {}

    public record RiderEarningsProfileDto(
        Long userId,
        String fullName,
        String phoneNumber,
        String vehicleType,
        String vehicleNumber,
        boolean isOnline,
        long completedDeliveries,
        long totalEarnedPaise,
        List<RiderEarningItemDto> deliveries
    ) {}

    private final DeliveryPartnerProfileRepository profileRepository;
    private final DeliveryAssignmentRepository assignmentRepository;
    private final OrderRepository orderRepository;
    private final OrderStatusHistoryRepository historyRepository;

    public RiderService(
        DeliveryPartnerProfileRepository profileRepository,
        DeliveryAssignmentRepository assignmentRepository,
        OrderRepository orderRepository,
        OrderStatusHistoryRepository historyRepository
    ) {
        this.profileRepository = profileRepository;
        this.assignmentRepository = assignmentRepository;
        this.orderRepository = orderRepository;
        this.historyRepository = historyRepository;
    }

    @Transactional(readOnly = true)
    public RiderEarningsProfileDto getEarningsProfile(Long riderId, String fullName, String phoneNumber) {
        DeliveryPartnerProfile profile = getProfile(riderId);
        List<DeliveryAssignment> completed = assignmentRepository
            .findByPartnerIdAndStatusInOrderByOfferedAtDesc(riderId, List.of("COMPLETED"));
        List<RiderEarningItemDto> items = completed.stream()
            .map(a -> {
                Order o = orderRepository.findById(a.getOrderId()).orElse(null);
                return new RiderEarningItemDto(
                    a.getId(),
                    a.getOrderId(),
                    o != null ? o.getOrderNumber() : ("ORD-" + a.getOrderId()),
                    a.getPayoutPaise(),
                    a.getCompletedAt()
                );
            })
            .toList();
        long totalEarned = items.stream().mapToLong(RiderEarningItemDto::payoutPaise).sum();
        return new RiderEarningsProfileDto(
            riderId, fullName, phoneNumber,
            profile.getVehicleType(), profile.getVehicleNumber(),
            Boolean.TRUE.equals(profile.getIsOnline()),
            items.size(), totalEarned, items
        );
    }

    @Transactional
    public RiderProfileDto updateAvailability(Long riderId, boolean isOnline) {
        DeliveryPartnerProfile profile = getProfile(riderId);
        profile.setIsOnline(isOnline);
        return toProfileDto(profileRepository.save(profile));
    }

    @Transactional
    public RiderProfileDto updateLocation(Long riderId, BigDecimal latitude, BigDecimal longitude) {
        DeliveryPartnerProfile profile = getProfile(riderId);
        profile.setCurrentLatitude(latitude);
        profile.setCurrentLongitude(longitude);
        profile.setLastLocationTime(OffsetDateTime.now());
        return toProfileDto(profileRepository.save(profile));
    }

    @Transactional(readOnly = true)
    public List<RiderAssignmentDto> getActiveAssignments(Long riderId) {
        return assignmentRepository
            .findByPartnerIdAndStatusInOrderByOfferedAtDesc(riderId, List.of("OFFERED", "ACCEPTED"))
            .stream()
            .map(this::toAssignmentDto)
            .toList();
    }

    @Transactional
    public RiderAssignmentDto acceptAssignment(Long assignmentId, Long riderId) {
        DeliveryAssignment assignment = getOwnedAssignment(assignmentId, riderId);
        if (!"OFFERED".equals(assignment.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_ASSIGNMENT_STATE",
                "Assignment is not in OFFERED state");
        }
        assignment.setStatus("ACCEPTED");
        assignment.setAcceptedAt(OffsetDateTime.now());
        DeliveryPartnerProfile profile = getProfile(riderId);
        profile.setIsBusy(true);
        profileRepository.save(profile);
        return toAssignmentDto(assignmentRepository.save(assignment));
    }

    @Transactional
    public RiderAssignmentDto pickupOrder(Long assignmentId, Long riderId) {
        DeliveryAssignment assignment = getOwnedAssignment(assignmentId, riderId);
        Order order = lockOrder(assignment.getOrderId());
        if (!"READY_FOR_PICKUP".equals(order.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION",
                "Order must be READY_FOR_PICKUP before pickup, was " + order.getStatus());
        }
        order.setStatus("PICKED_UP");
        order.setPickedUpAt(OffsetDateTime.now());
        orderRepository.save(order);
        historyRepository.save(new OrderStatusHistory(
            order.getId(), "READY_FOR_PICKUP", "PICKED_UP", riderId, "ROLE_DELIVERY_PARTNER", "Picked up by rider"));
        return toAssignmentDto(assignment);
    }

    @Transactional
    public RiderAssignmentDto markOutForDelivery(Long assignmentId, Long riderId) {
        DeliveryAssignment assignment = getOwnedAssignment(assignmentId, riderId);
        Order order = lockOrder(assignment.getOrderId());
        if (!"PICKED_UP".equals(order.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION",
                "Order must be PICKED_UP before OUT_FOR_DELIVERY, was " + order.getStatus());
        }
        order.setStatus("OUT_FOR_DELIVERY");
        orderRepository.save(order);
        historyRepository.save(new OrderStatusHistory(
            order.getId(), "PICKED_UP", "OUT_FOR_DELIVERY", riderId, "ROLE_DELIVERY_PARTNER", "Rider departed store"));
        return toAssignmentDto(assignment);
    }

    @Transactional
    public RiderAssignmentDto markDelivered(Long assignmentId, Long riderId, String otp) {
        DeliveryAssignment assignment = getOwnedAssignment(assignmentId, riderId);
        Order order = lockOrder(assignment.getOrderId());
        if (!"OUT_FOR_DELIVERY".equals(order.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION",
                "Order must be OUT_FOR_DELIVERY before DELIVERED, was " + order.getStatus());
        }
        String expectedOtp = order.getDeliveryOtp();
        if (expectedOtp != null && !expectedOtp.isBlank()) {
            if (otp == null || !expectedOtp.equals(otp.trim())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DELIVERY_OTP",
                    "Invalid delivery OTP. Please ask the customer for the 4-digit OTP.");
            }
        }
        order.setStatus("DELIVERED");
        orderRepository.save(order);
        assignment.setStatus("COMPLETED");
        assignment.setCompletedAt(OffsetDateTime.now());
        assignmentRepository.save(assignment);

        DeliveryPartnerProfile profile = getProfile(riderId);
        profile.setIsBusy(false);
        profileRepository.save(profile);

        historyRepository.save(new OrderStatusHistory(
            order.getId(), "OUT_FOR_DELIVERY", "DELIVERED", riderId, "ROLE_DELIVERY_PARTNER", "Order delivered"));
        return toAssignmentDto(assignment);
    }

    @Transactional
    public RiderAssignmentDto rejectAssignment(Long assignmentId, Long riderId) {
        DeliveryAssignment assignment = getOwnedAssignment(assignmentId, riderId);
        if (!"OFFERED".equals(assignment.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_ASSIGNMENT_STATE", "Only OFFERED assignments can be rejected");
        }
        assignment.setStatus("REJECTED");
        return toAssignmentDto(assignmentRepository.save(assignment));
    }

    @Transactional
    public RiderAssignmentDto markDeliveryFailed(Long assignmentId, Long riderId) {
        DeliveryAssignment assignment = getOwnedAssignment(assignmentId, riderId);
        Order order = lockOrder(assignment.getOrderId());
        if (!"OUT_FOR_DELIVERY".equals(order.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", "Order must be OUT_FOR_DELIVERY");
        }
        order.setStatus("DELIVERY_FAILED");
        orderRepository.save(order);
        assignment.setStatus("CANCELLED");
        assignmentRepository.save(assignment);
        DeliveryPartnerProfile profile = getProfile(riderId);
        profile.setIsBusy(false);
        profileRepository.save(profile);
        historyRepository.save(new OrderStatusHistory(
            order.getId(), "OUT_FOR_DELIVERY", "DELIVERY_FAILED", riderId, "ROLE_DELIVERY_PARTNER", "Delivery failed"));
        return toAssignmentDto(assignment);
    }

    private DeliveryPartnerProfile getProfile(Long riderId) {
        return profileRepository.findById(riderId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RIDER_PROFILE_NOT_FOUND",
                "Rider profile not found for user: " + riderId));
    }

    private DeliveryAssignment getOwnedAssignment(Long assignmentId, Long riderId) {
        DeliveryAssignment assignment = assignmentRepository.findById(assignmentId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSIGNMENT_NOT_FOUND",
                "Assignment not found: " + assignmentId));
        if (!assignment.getPartnerId().equals(riderId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ASSIGNMENT_FORBIDDEN",
                "Assignment belongs to another rider");
        }
        return assignment;
    }

    private Order lockOrder(Long orderId) {
        return orderRepository.findForUpdateById(orderId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND",
                "Order not found: " + orderId));
    }

    private RiderProfileDto toProfileDto(DeliveryPartnerProfile p) {
        return new RiderProfileDto(
            p.getUserId(), p.getVehicleType(), p.getVehicleNumber(),
            Boolean.TRUE.equals(p.getIsOnline()), Boolean.TRUE.equals(p.getIsBusy()),
            p.getCurrentLatitude(), p.getCurrentLongitude(), p.getLastLocationTime()
        );
    }

    private RiderAssignmentDto toAssignmentDto(DeliveryAssignment a) {
        Order o = orderRepository.findById(a.getOrderId()).orElse(null);
        return new RiderAssignmentDto(
            a.getId(),
            a.getOrderId(),
            o != null ? o.getOrderNumber() : "",
            o != null ? o.getStatus() : "",
            a.getStatus(),
            o != null ? o.getStoreId() : null,
            o != null ? o.getDeliveryRecipientName() : "",
            o != null ? o.getDeliveryAddressLine() : "",
            o != null ? o.getDeliveryPincode() : "",
            a.getPayoutPaise(),
            a.getOfferedAt()
        );
    }
}
