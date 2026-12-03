package com.quickkart.order.controller;

import com.quickkart.auth.StoreManagerPrincipal;
import com.quickkart.common.ApiResponse;
import com.quickkart.order.service.StoreFulfilmentService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/store-manager")
public class StoreManagerController {

    public record RejectOrderRequest(String reason) {}
    public record HandoverOrderRequest(String pickupToken) {}
    public record InventoryAdjustRequest(Long productId, int delta) {}
    public record LowStockAlertRequest(Long productId, String productName, int availableQuantity) {}

    private final StoreFulfilmentService fulfilmentService;

    public StoreManagerController(StoreFulfilmentService fulfilmentService) {
        this.fulfilmentService = fulfilmentService;
    }

    @GetMapping("/overview")
    public ApiResponse<StoreFulfilmentService.StoreOverviewDto> getOverview(Authentication auth) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(fulfilmentService.getOverview(principal.storeId()), "Store overview fetched");
    }

    @GetMapping("/orders")
    public ApiResponse<List<StoreFulfilmentService.StoreOrderDto>> listOrders(
        Authentication auth,
        @RequestParam(required = false) String status
    ) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(fulfilmentService.listOrders(principal.storeId(), status), "Store orders fetched");
    }

    @GetMapping("/inventory")
    public ApiResponse<List<StoreFulfilmentService.StoreInventoryItemDto>> listInventory(Authentication auth) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(fulfilmentService.listInventory(principal.storeId()), "Store inventory fetched");
    }

    @PostMapping("/inventory/adjustments")
    public ApiResponse<Void> adjustInventory(Authentication auth, @RequestBody InventoryAdjustRequest body) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        fulfilmentService.adjustInventory(principal.storeId(), body.productId(), body.delta());
        return ApiResponse.ok(null, "Inventory adjusted");
    }

    @PostMapping("/inventory/alert")
    public ApiResponse<Void> sendLowStockAlert(Authentication auth, @RequestBody LowStockAlertRequest body) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        fulfilmentService.sendLowStockAlert(principal.storeId(), principal.userId(), body.productId(), body.productName(), body.availableQuantity());
        return ApiResponse.ok(null, "Low stock alert sent to Admin");
    }

    @PostMapping("/orders/{id}/accept")
    public ApiResponse<StoreFulfilmentService.StoreOrderDto> acceptOrder(Authentication auth, @PathVariable Long id) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(fulfilmentService.acceptOrder(id, principal), "Order accepted");
    }

    @PostMapping("/orders/{id}/reject")
    public ApiResponse<StoreFulfilmentService.StoreOrderDto> rejectOrder(
        Authentication auth,
        @PathVariable Long id,
        @RequestBody(required = false) RejectOrderRequest body
    ) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(fulfilmentService.rejectOrder(id, principal, body != null ? body.reason() : null), "Order rejected");
    }

    @PostMapping("/orders/{id}/start-picking")
    public ApiResponse<StoreFulfilmentService.StoreOrderDto> startPicking(Authentication auth, @PathVariable Long id) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(fulfilmentService.startPicking(id, principal), "Picking started");
    }

    @PostMapping("/orders/{id}/items/{itemId}/pick")
    public ApiResponse<StoreFulfilmentService.StoreOrderDto> pickItem(
        Authentication auth,
        @PathVariable Long id,
        @PathVariable Long itemId
    ) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(fulfilmentService.pickItem(id, itemId, principal), "Item marked as picked");
    }

    @PostMapping("/orders/{id}/pack")
    public ApiResponse<StoreFulfilmentService.StoreOrderDto> packOrder(Authentication auth, @PathVariable Long id) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(fulfilmentService.packOrder(id, principal), "Order packed and ready for pickup");
    }

    @PostMapping("/orders/{id}/handover")
    public ApiResponse<StoreFulfilmentService.StoreOrderDto> handoverOrder(
        Authentication auth,
        @PathVariable Long id,
        @RequestBody HandoverOrderRequest body
    ) {
        StoreManagerPrincipal principal = (StoreManagerPrincipal) auth.getPrincipal();
        return ApiResponse.ok(fulfilmentService.handoverOrder(id, principal, body.pickupToken()), "Order handed over");
    }
}
