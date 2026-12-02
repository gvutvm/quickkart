package com.quickkart.admin.controller;

import com.quickkart.admin.service.AdminService;
import com.quickkart.common.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    public record InventoryUpdateRequest(Long storeId, Long productId, int onHandQuantity, int reorderThreshold) {}
    public record UserStatusRequest(String status) {}

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/overview")
    public ApiResponse<AdminService.AdminOverviewDto> getOverview() {
        return ApiResponse.ok(adminService.getOverview(), "Admin overview fetched");
    }

    @GetMapping("/orders")
    public ApiResponse<List<AdminService.AdminOrderDto>> listOrders(
        @RequestParam(required = false) String status,
        @RequestParam(required = false) Long storeId
    ) {
        return ApiResponse.ok(adminService.listOrders(status, storeId), "Orders fetched");
    }

    @GetMapping("/stores")
    public ApiResponse<List<AdminService.AdminStoreDto>> listStores() {
        return ApiResponse.ok(adminService.listStores(), "Stores fetched");
    }

    @PostMapping("/stores")
    public ResponseEntity<ApiResponse<AdminService.AdminStoreDto>> createStore(@RequestBody AdminService.AdminStoreDto req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(adminService.createStore(req), "Store created"));
    }

    @GetMapping("/categories")
    public ApiResponse<List<AdminService.AdminCategoryDto>> listCategories() {
        return ApiResponse.ok(adminService.listCategories(), "Categories fetched");
    }

    @PostMapping("/categories")
    public ResponseEntity<ApiResponse<AdminService.AdminCategoryDto>> createCategory(@RequestBody AdminService.AdminCategoryDto req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(adminService.createCategory(req), "Category created"));
    }

    @GetMapping("/products")
    public ApiResponse<List<AdminService.AdminProductDto>> listProducts() {
        return ApiResponse.ok(adminService.listProducts(), "Products fetched");
    }

    @PostMapping("/products")
    public ResponseEntity<ApiResponse<AdminService.AdminProductDto>> createProduct(@RequestBody AdminService.AdminProductDto req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(adminService.createProduct(req), "Product created"));
    }

    @GetMapping("/inventory")
    public ApiResponse<List<AdminService.AdminInventoryDto>> listInventory(@RequestParam(required = false) Long storeId) {
        return ApiResponse.ok(adminService.listInventory(storeId), "Inventory fetched");
    }

    @PutMapping("/inventory")
    public ApiResponse<Void> updateInventory(@RequestBody InventoryUpdateRequest req) {
        adminService.updateInventory(req.storeId(), req.productId(), req.onHandQuantity(), req.reorderThreshold());
        return ApiResponse.ok(null, "Inventory updated");
    }

    @GetMapping("/users")
    public ApiResponse<List<AdminService.AdminUserDto>> listUsers() {
        return ApiResponse.ok(adminService.listUsers(), "Users fetched");
    }

    @PatchMapping("/users/{id}/status")
    public ApiResponse<Void> updateUserStatus(@PathVariable Long id, @RequestBody UserStatusRequest req) {
        adminService.updateUserStatus(id, req.status());
        return ApiResponse.ok(null, "User status updated");
    }

    @GetMapping("/coupons")
    public ApiResponse<List<AdminService.AdminCouponDto>> listCoupons() {
        return ApiResponse.ok(adminService.listCoupons(), "Coupons fetched");
    }

    @PostMapping("/coupons")
    public ResponseEntity<ApiResponse<AdminService.AdminCouponDto>> createCoupon(@RequestBody AdminService.AdminCouponDto req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(adminService.createCoupon(req), "Coupon created"));
    }
}
