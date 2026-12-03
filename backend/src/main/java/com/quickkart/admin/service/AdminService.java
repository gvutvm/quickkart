package com.quickkart.admin.service;

import com.quickkart.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

@Service
public class AdminService {

    public record AdminOverviewDto(long totalOrders, long activeStores, long activeProducts, long totalRiders, long grossRevenuePaise) {}
    public record AdminStoreDto(Long id, String name, String code, String addressLine, String city, String pincode, BigDecimal latitude, BigDecimal longitude, Integer serviceRadiusMeters, String status) {}
    public record AdminCategoryDto(Integer id, String name, String slug, Integer displayOrder, Boolean isActive) {}
    public record AdminProductDto(Long id, String sku, String name, Integer categoryId, String unit, Long mrpPaise, Long sellingPricePaise, BigDecimal taxRatePercent, Boolean isActive) {}
    public record AdminInventoryDto(Long id, Long storeId, Long productId, String productName, Integer onHandQuantity, Integer reservedQuantity, Integer reorderThreshold) {}
    public record AdminUserDto(Long id, String fullName, String phoneNumber, String email, String status) {}
    public record AdminCouponDto(Integer id, String code, String discountType, Integer discountValue, Long minOrderValuePaise, Long maxDiscountPaise, Boolean isActive) {}
    public record AdminOrderDto(Long id, String orderNumber, Long storeId, Long customerId, String status, Long totalAmountPaise, OffsetDateTime placedAt) {}

    private final JdbcTemplate jdbcTemplate;

    public AdminService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public AdminOverviewDto getOverview() {
        Long totalOrders = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM orders", Long.class);
        Long activeStores = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM stores WHERE status = 'ACTIVE'", Long.class);
        Long activeProducts = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM products WHERE is_active = TRUE", Long.class);
        Long totalRiders = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM delivery_partner_profiles", Long.class);
        Long grossRevenue = jdbcTemplate.queryForObject(
            "SELECT COALESCE(SUM(total_amount_paise), 0) FROM orders WHERE status NOT IN ('CANCELLED', 'REJECTED')", Long.class);
        return new AdminOverviewDto(
            totalOrders != null ? totalOrders : 0L,
            activeStores != null ? activeStores : 0L,
            activeProducts != null ? activeProducts : 0L,
            totalRiders != null ? totalRiders : 0L,
            grossRevenue != null ? grossRevenue : 0L
        );
    }

    @Transactional
    public void cancelOrder(Long orderId) {
        int updated = jdbcTemplate.update(
            "UPDATE orders SET status = 'CANCELLED', cancelled_at = CURRENT_TIMESTAMP, cancellation_reason = 'Cancelled by Admin' WHERE id = ? AND status NOT IN ('DELIVERED', 'CANCELLED', 'REJECTED')",
            orderId
        );
        if (updated == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "CANNOT_CANCEL_ORDER", "Order cannot be cancelled");
        }
        jdbcTemplate.update("UPDATE payments SET status = 'REFUNDED' WHERE order_id = ? AND status = 'SUCCESS'", orderId);
    }

    @Transactional(readOnly = true)
    public List<AdminOrderDto> listOrders(String status, Long storeId) {
        StringBuilder sql = new StringBuilder("SELECT id, order_number, store_id, customer_id, status, total_amount_paise, placed_at FROM orders WHERE 1=1");
        new Object();
        var params = new java.util.ArrayList<Object>();
        if (status != null && !status.isBlank()) {
            sql.append(" AND status = ?");
            params.add(status.trim().toUpperCase());
        }
        if (storeId != null) {
            sql.append(" AND store_id = ?");
            params.add(storeId);
        }
        sql.append(" ORDER BY placed_at DESC LIMIT 200");
        return jdbcTemplate.query(sql.toString(), (rs, rowNum) -> new AdminOrderDto(
            rs.getLong("id"), rs.getString("order_number"), rs.getLong("store_id"),
            rs.getLong("customer_id"), rs.getString("status"), rs.getLong("total_amount_paise"),
            rs.getObject("placed_at", OffsetDateTime.class)
        ), params.toArray());
    }

    @Transactional(readOnly = true)
    public List<AdminStoreDto> listStores() {
        return jdbcTemplate.query(
            "SELECT id, name, code, address_line, city, pincode, latitude, longitude, service_radius_meters, status FROM stores ORDER BY id ASC",
            (rs, rowNum) -> new AdminStoreDto(
                rs.getLong("id"), rs.getString("name"), rs.getString("code"), rs.getString("address_line"),
                rs.getString("city"), rs.getString("pincode"), rs.getBigDecimal("latitude"),
                rs.getBigDecimal("longitude"), rs.getInt("service_radius_meters"), rs.getString("status")
            ));
    }

    @Transactional
    public AdminStoreDto createStore(AdminStoreDto req) {
        Long id = jdbcTemplate.queryForObject(
            """
            INSERT INTO stores (name, code, address_line, city, pincode, latitude, longitude, service_radius_meters, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
            """,
            Long.class,
            req.name(), req.code(), req.addressLine(), req.city(), req.pincode(),
            req.latitude(), req.longitude(), req.serviceRadiusMeters() != null ? req.serviceRadiusMeters() : 5000,
            req.status() != null ? req.status() : "ACTIVE"
        );
        // Seed initial inventory for the new store
        jdbcTemplate.update(
            """
            INSERT INTO store_inventory (store_id, product_id, on_hand_quantity, reserved_quantity, reorder_threshold)
            SELECT ?, id, 50, 0, 10 FROM products WHERE is_active = TRUE
            ON CONFLICT (store_id, product_id) DO NOTHING
            """,
            id
        );
        // Auto-create a Store Manager login for this store using env var or a random generated password
        String defaultMgrPassword = System.getenv("STORE_MANAGER_DEFAULT_PASSWORD");
        if (defaultMgrPassword == null || defaultMgrPassword.isBlank()) {
            defaultMgrPassword = java.util.UUID.randomUUID().toString();
        }
        String mgrEmail = "manager." + req.code().trim().toLowerCase().replaceAll("[^a-z0-9]", "") + "@quickkart.internal";
        String mgrPhone = "+919000" + String.format("%06d", id % 1000000);
        Long mgrId = jdbcTemplate.queryForObject(
            """
            INSERT INTO users (phone_number, email, password_hash, full_name, status)
            VALUES (?, ?, crypt(?, gen_salt('bf', 10)), ?, 'ACTIVE')
            RETURNING id
            """,
            Long.class,
            mgrPhone, mgrEmail, defaultMgrPassword, req.name() + " Manager"
        );
        jdbcTemplate.update(
            "INSERT INTO user_roles (user_id, role_id) SELECT ?, id FROM roles WHERE name = 'ROLE_STORE_MANAGER'",
            mgrId
        );
        jdbcTemplate.update(
            "INSERT INTO store_manager_assignments (user_id, store_id) VALUES (?, ?)",
            mgrId, id
        );
        return new AdminStoreDto(id, req.name(), req.code(), req.addressLine(), req.city(), req.pincode(),
            req.latitude(), req.longitude(), req.serviceRadiusMeters() != null ? req.serviceRadiusMeters() : 5000,
            req.status() != null ? req.status() : "ACTIVE");
    }

    @Transactional(readOnly = true)
    public List<AdminCategoryDto> listCategories() {
        return jdbcTemplate.query(
            "SELECT id, name, slug, display_order, is_active FROM categories ORDER BY display_order ASC, id ASC",
            (rs, rowNum) -> new AdminCategoryDto(
                rs.getInt("id"), rs.getString("name"), rs.getString("slug"),
                rs.getInt("display_order"), rs.getBoolean("is_active")
            ));
    }

    @Transactional
    public AdminCategoryDto createCategory(AdminCategoryDto req) {
        Integer id = jdbcTemplate.queryForObject(
            "INSERT INTO categories (name, slug, display_order, is_active) VALUES (?, ?, ?, ?) RETURNING id",
            Integer.class,
            req.name(), req.slug(), req.displayOrder() != null ? req.displayOrder() : 0,
            req.isActive() != null ? req.isActive() : true
        );
        return new AdminCategoryDto(id, req.name(), req.slug(),
            req.displayOrder() != null ? req.displayOrder() : 0,
            req.isActive() != null ? req.isActive() : true);
    }

    @Transactional(readOnly = true)
    public List<AdminProductDto> listProducts() {
        return jdbcTemplate.query(
            "SELECT id, sku, name, category_id, unit, mrp_paise, selling_price_paise, tax_rate_percent, is_active FROM products ORDER BY id ASC",
            (rs, rowNum) -> new AdminProductDto(
                rs.getLong("id"), rs.getString("sku"), rs.getString("name"), rs.getInt("category_id"),
                rs.getString("unit"), rs.getLong("mrp_paise"), rs.getLong("selling_price_paise"),
                rs.getBigDecimal("tax_rate_percent"), rs.getBoolean("is_active")
            ));
    }

    @Transactional
    public AdminProductDto createProduct(AdminProductDto req) {
        Long id = jdbcTemplate.queryForObject(
            """
            INSERT INTO products (sku, name, category_id, unit, mrp_paise, selling_price_paise, tax_rate_percent, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
            """,
            Long.class,
            req.sku(), req.name(), req.categoryId(), req.unit(), req.mrpPaise(), req.sellingPricePaise(),
            req.taxRatePercent() != null ? req.taxRatePercent() : BigDecimal.ZERO,
            req.isActive() != null ? req.isActive() : true
        );
        jdbcTemplate.update(
            """
            INSERT INTO store_inventory (store_id, product_id, on_hand_quantity, reserved_quantity, reorder_threshold)
            SELECT id, ?, 50, 0, 10 FROM stores WHERE status = 'ACTIVE'
            ON CONFLICT (store_id, product_id) DO NOTHING
            """,
            id
        );
        return new AdminProductDto(id, req.sku(), req.name(), req.categoryId(), req.unit(), req.mrpPaise(),
            req.sellingPricePaise(), req.taxRatePercent() != null ? req.taxRatePercent() : BigDecimal.ZERO,
            req.isActive() != null ? req.isActive() : true);
    }

    @Transactional
    public void updateStoreStatus(Long storeId, String status) {
        int updated = jdbcTemplate.update("UPDATE stores SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", status, storeId);
        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "STORE_NOT_FOUND", "Store not found: " + storeId);
        }
    }

    @Transactional
    public void deleteStore(Long storeId, boolean permanent) {
        if (permanent) {
            jdbcTemplate.update("DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE store_id = ?)", storeId);
            jdbcTemplate.update("DELETE FROM delivery_assignments WHERE order_id IN (SELECT id FROM orders WHERE store_id = ?)", storeId);
            jdbcTemplate.update("DELETE FROM orders WHERE store_id = ?", storeId);
        } else {
            Long refs = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM orders WHERE store_id = ?", Long.class, storeId);
            if (refs != null && refs > 0) {
                jdbcTemplate.update("UPDATE stores SET status = 'INACTIVE', updated_at = CURRENT_TIMESTAMP WHERE id = ?", storeId);
                return;
            }
        }
        jdbcTemplate.update("DELETE FROM store_inventory WHERE store_id = ?", storeId);
        jdbcTemplate.update("DELETE FROM store_manager_assignments WHERE store_id = ?", storeId);
        int deleted = jdbcTemplate.update("DELETE FROM stores WHERE id = ?", storeId);
        if (deleted == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "STORE_NOT_FOUND", "Store not found: " + storeId);
        }
    }

    @Transactional
    public void deleteProduct(Long productId) {
        Long refs = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM order_items WHERE product_id = ?", Long.class, productId);
        if (refs != null && refs > 0) {
            jdbcTemplate.update("UPDATE products SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?", productId);
            return;
        }
        jdbcTemplate.update("DELETE FROM store_inventory WHERE product_id = ?", productId);
        int deleted = jdbcTemplate.update("DELETE FROM products WHERE id = ?", productId);
        if (deleted == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "PRODUCT_NOT_FOUND", "Product not found: " + productId);
        }
    }

    @Transactional(readOnly = true)
    public List<AdminInventoryDto> listInventory(Long storeId) {
        String baseSql = """
            SELECT si.id, si.store_id, si.product_id, p.name AS product_name, si.on_hand_quantity, si.reserved_quantity, si.reorder_threshold
            FROM store_inventory si JOIN products p ON p.id = si.product_id
            """;
        if (storeId == null) {
            return jdbcTemplate.query(
                baseSql + " ORDER BY si.store_id ASC, si.product_id ASC",
                (rs, rowNum) -> new AdminInventoryDto(
                    rs.getLong("id"), rs.getLong("store_id"), rs.getLong("product_id"), rs.getString("product_name"),
                    rs.getInt("on_hand_quantity"), rs.getInt("reserved_quantity"), rs.getInt("reorder_threshold")
                ));
        }
        return jdbcTemplate.query(
            baseSql + " WHERE si.store_id = ? ORDER BY si.store_id ASC, si.product_id ASC",
            (rs, rowNum) -> new AdminInventoryDto(
                rs.getLong("id"), rs.getLong("store_id"), rs.getLong("product_id"), rs.getString("product_name"),
                rs.getInt("on_hand_quantity"), rs.getInt("reserved_quantity"), rs.getInt("reorder_threshold")
            ), storeId);
    }

    @Transactional
    public void updateInventory(Long storeId, Long productId, int onHandQuantity, int reorderThreshold) {
        int updated = jdbcTemplate.update(
            "UPDATE store_inventory SET on_hand_quantity = ?, reorder_threshold = ?, updated_at = CURRENT_TIMESTAMP WHERE store_id = ? AND product_id = ?",
            onHandQuantity, reorderThreshold, storeId, productId
        );
        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "INVENTORY_NOT_FOUND", "Inventory record not found");
        }
    }

    @Transactional(readOnly = true)
    public List<AdminUserDto> listUsers() {
        return jdbcTemplate.query(
            "SELECT id, full_name, phone_number, email, status FROM users ORDER BY id ASC",
            (rs, rowNum) -> new AdminUserDto(
                rs.getLong("id"), rs.getString("full_name"), rs.getString("phone_number"),
                rs.getString("email"), rs.getString("status")
            ));
    }

    @Transactional
    public void updateUserStatus(Long userId, String status) {
        int updated = jdbcTemplate.update("UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", status, userId);
        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found: " + userId);
        }
    }

    @Transactional(readOnly = true)
    public List<AdminCouponDto> listCoupons() {
        return jdbcTemplate.query(
            "SELECT id, code, discount_type, discount_value, min_order_value_paise, max_discount_paise, is_active FROM coupons ORDER BY id ASC",
            (rs, rowNum) -> new AdminCouponDto(
                rs.getInt("id"), rs.getString("code"), rs.getString("discount_type"),
                rs.getInt("discount_value"), rs.getLong("min_order_value_paise"),
                rs.getObject("max_discount_paise", Long.class), rs.getBoolean("is_active")
            ));
    }

    @Transactional
    public AdminCouponDto createCoupon(AdminCouponDto req) {
        Integer id = jdbcTemplate.queryForObject(
            """
            INSERT INTO coupons (code, discount_type, discount_value, min_order_value_paise, max_discount_paise, valid_from, valid_until, is_active)
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '30 days', ?) RETURNING id
            """,
            Integer.class,
            req.code(), req.discountType(), req.discountValue(),
            req.minOrderValuePaise() != null ? req.minOrderValuePaise() : 0L,
            req.maxDiscountPaise(), req.isActive() != null ? req.isActive() : true
        );
        return new AdminCouponDto(id, req.code(), req.discountType(), req.discountValue(),
            req.minOrderValuePaise() != null ? req.minOrderValuePaise() : 0L,
            req.maxDiscountPaise(), req.isActive() != null ? req.isActive() : true);
    }

    @Transactional
    public void toggleCoupon(Integer id, boolean isActive) {
        int updated = jdbcTemplate.update("UPDATE coupons SET is_active = ? WHERE id = ?", isActive, id);
        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "COUPON_NOT_FOUND", "Coupon not found: " + id);
        }
    }

    @Transactional
    public void deleteCoupon(Integer id) {
        int deleted = jdbcTemplate.update("DELETE FROM coupons WHERE id = ?", id);
        if (deleted == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "COUPON_NOT_FOUND", "Coupon not found: " + id);
        }
    }

    public record LowStockAlertDto(Long id, Long storeId, String message, OffsetDateTime createdAt) {}

    @Transactional(readOnly = true)
    public List<LowStockAlertDto> listLowStockAlerts() {
        return jdbcTemplate.query(
            "SELECT id, entity_id::bigint AS store_id, safe_metadata->>'message' AS msg, created_at FROM audit_logs WHERE action = 'LOW_STOCK_ALERT' ORDER BY created_at DESC LIMIT 20",
            (rs, rowNum) -> new LowStockAlertDto(
                rs.getLong("id"), rs.getLong("store_id"), rs.getString("msg"),
                rs.getObject("created_at", OffsetDateTime.class)
            ));
    }

    @Transactional
    public void dismissLowStockAlert(Long id) {
        jdbcTemplate.update("DELETE FROM audit_logs WHERE id = ? AND action = 'LOW_STOCK_ALERT'", id);
    }
}
