package com.quickkart.order.controller;

import com.quickkart.auth.StoreManagerPrincipal;
import com.quickkart.common.ApiResponse;
import com.quickkart.order.dto.AddressDto;
import com.quickkart.order.service.OrderService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/customer/addresses")
public class AddressController {

    public record CreateAddressRequest(
        String label,
        String recipientName,
        String recipientPhone,
        String flatHouseNo,
        String buildingStreet,
        String landmark,
        String city,
        String state,
        String pincode
    ) {}

    private final OrderService orderService;

    public AddressController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping
    public ApiResponse<List<AddressDto>> listAddresses(Authentication auth) {
        Long customerId = auth != null && auth.getPrincipal() instanceof StoreManagerPrincipal p ? p.userId() : null;
        return ApiResponse.ok(orderService.listCustomerAddresses(customerId), "Addresses fetched successfully");
    }

    @PostMapping
    public ResponseEntity<ApiResponse<AddressDto>> createAddress(
        Authentication auth,
        @RequestBody CreateAddressRequest req
    ) {
        Long customerId = auth != null && auth.getPrincipal() instanceof StoreManagerPrincipal p ? p.userId() : null;
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.ok(orderService.createCustomerAddress(customerId, req), "Address added"));
    }

    @PutMapping("/{id}")
    public ApiResponse<AddressDto> updateAddress(
        Authentication auth,
        @PathVariable Long id,
        @RequestBody CreateAddressRequest req
    ) {
        Long customerId = auth != null && auth.getPrincipal() instanceof StoreManagerPrincipal p ? p.userId() : null;
        return ApiResponse.ok(orderService.updateCustomerAddress(customerId, id, req), "Address updated");
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deleteAddress(Authentication auth, @PathVariable Long id) {
        Long customerId = auth != null && auth.getPrincipal() instanceof StoreManagerPrincipal p ? p.userId() : null;
        orderService.deleteCustomerAddress(customerId, id);
        return ApiResponse.ok(null, "Address deleted");
    }
}
