package com.quickkart.rider.controller;

import com.quickkart.auth.StoreManagerPrincipal;
import com.quickkart.common.ApiResponse;
import com.quickkart.rider.service.RiderService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/rider")
public class RiderController {

    public record AvailabilityRequest(@NotNull Boolean isOnline) {}
    public record LocationRequest(@NotNull BigDecimal latitude, @NotNull BigDecimal longitude) {}

    private final RiderService riderService;

    public RiderController(RiderService riderService) {
        this.riderService = riderService;
    }

    @GetMapping("/profile")
    public ApiResponse<RiderService.RiderEarningsProfileDto> getProfile(Authentication auth) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(
            riderService.getEarningsProfile(principal.userId(), principal.fullName(), principal.phoneNumber()),
            "Rider profile fetched"
        );
    }

    @PatchMapping("/availability")
    public ApiResponse<RiderService.RiderProfileDto> updateAvailability(
        Authentication auth,
        @Valid @RequestBody AvailabilityRequest request
    ) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(riderService.updateAvailability(principal.userId(), request.isOnline()),
            "Availability updated");
    }

    @PostMapping("/location")
    public ApiResponse<RiderService.RiderProfileDto> updateLocation(
        Authentication auth,
        @Valid @RequestBody LocationRequest request
    ) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(riderService.updateLocation(principal.userId(), request.latitude(), request.longitude()),
            "Location updated");
    }

    @GetMapping("/assignments/active")
    public ApiResponse<List<RiderService.RiderAssignmentDto>> getActiveAssignments(Authentication auth) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(riderService.getActiveAssignments(principal.userId()), "Active assignments fetched");
    }

    @PostMapping("/assignments/{id}/accept")
    public ApiResponse<RiderService.RiderAssignmentDto> acceptAssignment(Authentication auth, @PathVariable Long id) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(riderService.acceptAssignment(id, principal.userId()), "Assignment accepted");
    }

    @PostMapping("/assignments/{id}/pickup")
    public ApiResponse<RiderService.RiderAssignmentDto> pickupOrder(Authentication auth, @PathVariable Long id) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(riderService.pickupOrder(id, principal.userId()), "Order picked up");
    }

    @PostMapping("/assignments/{id}/out-for-delivery")
    public ApiResponse<RiderService.RiderAssignmentDto> markOutForDelivery(Authentication auth, @PathVariable Long id) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(riderService.markOutForDelivery(id, principal.userId()), "Order out for delivery");
    }

    public record DeliverOrderRequest(String otp) {}

    @PostMapping("/assignments/{id}/deliver")
    public ApiResponse<RiderService.RiderAssignmentDto> markDelivered(
            Authentication auth,
            @PathVariable Long id,
            @RequestBody(required = false) DeliverOrderRequest body) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(
            riderService.markDelivered(id, principal.userId(), body != null ? body.otp() : null),
            "Order delivered"
        );
    }

    @PostMapping("/assignments/{id}/reject")
    public ApiResponse<RiderService.RiderAssignmentDto> rejectAssignment(Authentication auth, @PathVariable Long id) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(riderService.rejectAssignment(id, principal.userId()), "Assignment rejected");
    }

    @PostMapping("/assignments/{id}/fail")
    public ApiResponse<RiderService.RiderAssignmentDto> markDeliveryFailed(Authentication auth, @PathVariable Long id) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(riderService.markDeliveryFailed(id, principal.userId()), "Delivery marked failed");
    }
}
