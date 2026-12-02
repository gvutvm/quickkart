# QuickKart — Database Schema Specification (Refined)

## 1. Relational Model Overview & Concurrency Proof

QuickKart uses a single **PostgreSQL 19.0** relational database (running natively on Windows localhost:5432). All monetary values are represented in **paise as 64-bit integers (`BIGINT`)** (1 INR = 100 paise) to eliminate floating-point precision loss. All timestamps are stored with time zone in UTC (`TIMESTAMP WITH TIME ZONE`).

---

## 2. Inventory Concurrency & Mathematical Proof of Zero Overselling

### 2.1 The Invariants
Let $Q_{on\_hand}(p, s)$ be the physical stock of product $p$ at store $s$.
Let $Q_{reserved}(p, s)$ be the quantity held for active unfulfilled orders.
Let $Q_{available}(p, s) = Q_{on\_hand}(p, s) - Q_{reserved}(p, s)$.

1. **Physical Invariant:** $\forall p, s: \quad Q_{on\_hand}(p, s) \ge Q_{reserved}(p, s) \ge 0$.
2. **Availability Invariant:** $\forall p, s: \quad Q_{available}(p, s) \ge 0$.

### 2.2 Proof of Mutual Exclusion & Deadlock Prevention
- **The Deadlock Threat:** If Transaction $T_1$ reserves items $\{p_1, p_2\}$ while Transaction $T_2$ reserves $\{p_2, p_1\}$, an un-ordered locking strategy risks a classic circular wait deadlock.
- **The Solution (Ordered Pessimistic Locking):** 
  Before executing reservation updates, the backend sorts all product IDs in the incoming basket in strict ascending order: $p_1 < p_2 < \dots < p_n$.
  The transaction executes:
  ```sql
  SELECT id, product_id, on_hand_quantity, reserved_quantity 
  FROM store_inventory 
  WHERE store_id = :storeId AND product_id IN (:sortedProductIds)
  ORDER BY product_id ASC 
  FOR UPDATE;
  ```
  Because all concurrent transactions acquire row locks in the exact same global order, circular wait is mathematically impossible, guaranteeing **deadlock-freedom**.

- **The Race Condition Proof:**
  Suppose $Q_{available} = 1$, and two transactions $T_1$ and $T_2$ attempt to reserve 1 unit simultaneously.
  - $T_1$ acquires the exclusive row lock via `SELECT ... FOR UPDATE`.
  - $T_2$ is blocked waiting for $T_1$'s lock.
  - $T_1$ verifies $(Q_{on\_hand} - Q_{reserved}) \ge 1$, increments $Q_{reserved}$ from 0 to 1, creates the order, and commits.
  - The lock is released; $T_2$ resumes and reads the freshly committed state: $Q_{on\_hand} = 1, Q_{reserved} = 1 \implies Q_{available} = 0$.
  - $T_2$'s verification check $(0 \ge 1)$ evaluates to `FALSE`.
  - $T_2$ immediately aborts and returns HTTP `409 Conflict` (`INSUFFICIENT_STOCK`).
  - **Conclusion:** $Q_{available}$ can never become negative under any concurrent interleaving.

### 2.3 Reservation Expiry & Scheduled Reaper
- Every order placed in `PLACED` state carries a reservation TTL of 15 minutes (`reservation_expires_at = placed_at + INTERVAL '15 minutes'`).
- A background Spring `@Scheduled` worker runs every 60 seconds:
  ```sql
  SELECT id, store_id FROM orders 
  WHERE status = 'PLACED' 
    AND placed_at < NOW() - INTERVAL '15 minutes'
  FOR UPDATE SKIP LOCKED;
  ```
  For each expired order:
  - Iterates over items and decrements `reserved_quantity`:
    `UPDATE store_inventory SET reserved_quantity = reserved_quantity - :qty WHERE store_id = :sId AND product_id = :pId;`
  - Sets order status to `CANCELLED` (reason: `RESERVATION_EXPIRED`).
  - Sets payment status to `FAILED`.
  - Writes an entry to `inventory_movements` and `audit_logs`.

### 2.4 Idempotent Order Cancellation & Transactional Atomicity
- **Single Transaction Boundary:** Order status cancellation and inventory reservation release execute inside the **exact same `@Transactional(rollbackFor = Exception.class)` boundary**.
- **Rollback Guarantee:** If an error, timeout, or constraint failure occurs while releasing reserved stock, Spring's transaction manager issues an immediate database `ROLLBACK`. The cancellation of the order is reverted, ensuring that an order can never be marked cancelled without its stock being successfully released.
- **Concurrent Double-Release Prevention:** To guarantee strict idempotence against simultaneous customer cancellations, payment failure webhooks, and 15-minute background reaper executions, cancellation enforces an atomic conditional state update:
  ```sql
  UPDATE orders 
  SET status = 'CANCELLED', cancellation_reason = :reason, updated_at = CURRENT_TIMESTAMP 
  WHERE id = :orderId AND status IN ('PLACED', 'ACCEPTED', 'PICKING');
  ```
  Because PostgreSQL acquires an exclusive row lock on the updated order row:
  - Exactly **one** concurrent execution succeeds with `rows_updated == 1`.
  - All competing concurrent executions receive `rows_updated == 0` and immediately exit without modifying inventory. This mathematically prevents duplicate stock release under any race condition.
- **Ordered Stock Release (Deadlock-Free):** When `rows_updated == 1`, items are processed strictly in ascending product-ID order (`ORDER BY product_id ASC`) to eliminate circular wait deadlocks:
  ```sql
  UPDATE store_inventory 
  SET reserved_quantity = reserved_quantity - :qty,
      version = version + 1,
      updated_at = CURRENT_TIMESTAMP 
  WHERE store_id = :storeId AND product_id = :productId;
  ```
  An immutable ledger entry is written to `inventory_movements` (`movement_type = 'ORDER_RELEASED'`, `reference_id = :orderId`).
- **Store Handover (`PICKED_UP`):** When the delivery partner collects the packed bag, the reservation is finalized into permanent stock reduction:
  ```sql
  UPDATE store_inventory 
  SET on_hand_quantity = on_hand_quantity - :qty,
      reserved_quantity = reserved_quantity - :qty,
      version = version + 1,
      updated_at = CURRENT_TIMESTAMP
  WHERE store_id = :sId AND product_id = :pId;
  ```
  This guarantees that stock is never deducted twice.

---

## 3. Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned_to
    USERS ||--o| DELIVERY_PARTNER_PROFILES : has
    USERS ||--o{ STORE_MANAGER_ASSIGNMENTS : assigned_to
    USERS ||--o{ ADDRESSES : owns
    STORES ||--o{ STORE_MANAGER_ASSIGNMENTS : manages

    CATEGORIES ||--o{ CATEGORIES : parent_category
    CATEGORIES ||--o{ PRODUCTS : categorizes
    PRODUCTS ||--o{ STORE_INVENTORY : stocked_in
    STORES ||--o{ STORE_INVENTORY : holds

    STORE_INVENTORY ||--o{ INVENTORY_MOVEMENTS : logs
    
    USERS ||--o{ CARTS : creates
    STORES ||--o{ CARTS : assigned_to
    CARTS ||--o{ CART_ITEMS : contains
    PRODUCTS ||--o{ CART_ITEMS : references

    USERS ||--o{ ORDERS : places
    STORES ||--o{ ORDERS : fulfills
    ADDRESSES ||--o{ ORDERS : delivers_to
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_STATUS_HISTORY : tracks
    ORDERS ||--o| PAYMENTS : billed_in
    PAYMENTS ||--o{ REFUNDS : settles
    
    ORDERS ||--o{ DELIVERY_ASSIGNMENTS : dispatched_to
    USERS ||--o{ DELIVERY_ASSIGNMENTS : assigned_to
    DELIVERY_ASSIGNMENTS ||--o{ DELIVERY_LOCATIONS : tracks
    ORDERS ||--o| DELIVERY_OTPS : verified_by

    USERS ||--o{ SUPPORT_TICKETS : creates
    ORDERS ||--o{ SUPPORT_TICKETS : references
    USERS ||--o{ REVIEWS : writes
    PRODUCTS ||--o{ REVIEWS : reviews
    ORDERS ||--o{ REVIEWS : ordered_in
```

---

## 4. Refined Schema Definitions (23 Clean Tables)

### 4.1 Identity, Users & Roles

```sql
-- Roles Table
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE, -- 'ROLE_CUSTOMER', 'ROLE_DELIVERY_PARTNER', 'ROLE_STORE_MANAGER', 'ROLE_ADMIN'
    description VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Users Table (Consolidated with Customer Profile fields)
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    phone_number VARCHAR(20) NOT NULL UNIQUE,
    email VARCHAR(255) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    avatar_url VARCHAR(500),
    preferred_language VARCHAR(10) DEFAULT 'en' NOT NULL,
    status VARCHAR(30) DEFAULT 'ACTIVE' NOT NULL CHECK (status IN ('ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- User Roles Junction
CREATE TABLE user_roles (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    PRIMARY KEY (user_id, role_id)
);

-- Delivery Partner Profiles
CREATE TABLE delivery_partner_profiles (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(50) NOT NULL CHECK (vehicle_type IN ('BICYCLE', 'MOTORCYCLE', 'EV_SCOOTER')),
    vehicle_number VARCHAR(50),
    is_online BOOLEAN DEFAULT FALSE NOT NULL,
    is_busy BOOLEAN DEFAULT FALSE NOT NULL,
    verification_status VARCHAR(30) DEFAULT 'VERIFIED' NOT NULL CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    current_latitude NUMERIC(10, 7),
    current_longitude NUMERIC(10, 7),
    last_location_time TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Customer Addresses
CREATE TABLE addresses (
    id BIGSERIAL PRIMARY KEY,
    customer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label VARCHAR(50) DEFAULT 'Home' NOT NULL CHECK (label IN ('Home', 'Work', 'Other')),
    recipient_name VARCHAR(150) NOT NULL,
    recipient_phone VARCHAR(20) NOT NULL,
    flat_house_no VARCHAR(150) NOT NULL,
    building_street VARCHAR(255) NOT NULL,
    landmark VARCHAR(255),
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    pincode VARCHAR(20) NOT NULL,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
```

### 4.2 Stores, Assignments & Catalogue

```sql
-- Stores Table
CREATE TABLE stores (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    address_line VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    pincode VARCHAR(20) NOT NULL,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    service_radius_meters INT DEFAULT 5000 NOT NULL CHECK (service_radius_meters > 0),
    service_polygon JSONB,
    opening_time TIME NOT NULL DEFAULT '06:00:00',
    closing_time TIME NOT NULL DEFAULT '23:00:00',
    status VARCHAR(30) DEFAULT 'ACTIVE' NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE', 'TEMPORARILY_CLOSED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Store Manager Assignments
CREATE TABLE store_manager_assignments (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uq_user_store UNIQUE (user_id, store_id)
);

-- Categories Table (Hierarchical)
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    parent_id INT REFERENCES categories(id) ON DELETE SET NULL,
    image_url VARCHAR(500),
    display_order INT DEFAULT 0 NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Products Table
CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    sku VARCHAR(64) NOT NULL UNIQUE,
    barcode VARCHAR(64) UNIQUE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category_id INT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    image_url VARCHAR(500),
    unit VARCHAR(50) NOT NULL,
    mrp_paise BIGINT NOT NULL CHECK (mrp_paise >= 0),
    selling_price_paise BIGINT NOT NULL CHECK (selling_price_paise >= 0 AND selling_price_paise <= mrp_paise),
    tax_rate_percent NUMERIC(5, 2) DEFAULT 0.00 NOT NULL CHECK (tax_rate_percent >= 0),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
```

### 4.3 Inventory & Ledger

```sql
-- Store Inventory
CREATE TABLE store_inventory (
    id BIGSERIAL PRIMARY KEY,
    store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    on_hand_quantity INT NOT NULL DEFAULT 0 CHECK (on_hand_quantity >= 0),
    reserved_quantity INT NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
    reorder_threshold INT NOT NULL DEFAULT 10 CHECK (reorder_threshold >= 0),
    version BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uq_store_product UNIQUE (store_id, product_id),
    CONSTRAINT chk_stock_invariant CHECK (on_hand_quantity >= reserved_quantity)
);

-- Inventory Movement Ledger
CREATE TABLE inventory_movements (
    id BIGSERIAL PRIMARY KEY,
    store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    movement_type VARCHAR(50) NOT NULL CHECK (movement_type IN ('PURCHASE_RECEIPT', 'ORDER_RESERVED', 'ORDER_RELEASED', 'ORDER_FULFILLED', 'MANUAL_CORRECTION', 'DAMAGE', 'WASTAGE')),
    quantity_changed INT NOT NULL,
    previous_on_hand INT NOT NULL,
    new_on_hand INT NOT NULL,
    previous_reserved INT NOT NULL,
    new_reserved INT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    reference_id VARCHAR(100),
    actor_id BIGINT REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
```

### 4.4 Cart, Orders & Payments

```sql
-- Carts
CREATE TABLE carts (
    id BIGSERIAL PRIMARY KEY,
    customer_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    store_id BIGINT REFERENCES stores(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Cart Items
CREATE TABLE cart_items (
    id BIGSERIAL PRIMARY KEY,
    cart_id BIGINT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INT NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uq_cart_product UNIQUE (cart_id, product_id)
);

-- Coupons
CREATE TABLE coupons (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('PERCENTAGE', 'FIXED_AMOUNT')),
    discount_value INT NOT NULL CHECK (discount_value > 0),
    min_order_value_paise BIGINT DEFAULT 0 NOT NULL,
    max_discount_paise BIGINT,
    usage_limit_per_user INT DEFAULT 1 NOT NULL,
    total_usage_limit INT,
    current_usage_count INT DEFAULT 0 NOT NULL,
    valid_from TIMESTAMP WITH TIME ZONE NOT NULL,
    valid_until TIMESTAMP WITH TIME ZONE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Orders
CREATE TABLE orders (
    id BIGSERIAL PRIMARY KEY,
    order_number VARCHAR(64) NOT NULL UNIQUE,
    idempotency_key VARCHAR(128) UNIQUE,
    customer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
    status VARCHAR(30) NOT NULL CHECK (status IN ('PLACED', 'ACCEPTED', 'PICKING', 'PACKED', 'READY_FOR_PICKUP', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'REJECTED', 'DELIVERY_FAILED', 'RETURNED')),
    
    delivery_recipient_name VARCHAR(150) NOT NULL,
    delivery_recipient_phone VARCHAR(20) NOT NULL,
    delivery_address_line VARCHAR(500) NOT NULL,
    delivery_landmark VARCHAR(255),
    delivery_pincode VARCHAR(20) NOT NULL,
    delivery_latitude NUMERIC(10, 7) NOT NULL,
    delivery_longitude NUMERIC(10, 7) NOT NULL,

    item_subtotal_paise BIGINT NOT NULL CHECK (item_subtotal_paise >= 0),
    item_discount_paise BIGINT DEFAULT 0 NOT NULL CHECK (item_discount_paise >= 0),
    coupon_discount_paise BIGINT DEFAULT 0 NOT NULL CHECK (coupon_discount_paise >= 0),
    delivery_fee_paise BIGINT DEFAULT 0 NOT NULL CHECK (delivery_fee_paise >= 0),
    platform_fee_paise BIGINT DEFAULT 0 NOT NULL CHECK (platform_fee_paise >= 0),
    tax_paise BIGINT DEFAULT 0 NOT NULL CHECK (tax_paise >= 0),
    total_amount_paise BIGINT NOT NULL CHECK (total_amount_paise >= 0),
    coupon_id INT REFERENCES coupons(id),

    pickup_token VARCHAR(20),
    placed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    accepted_at TIMESTAMP WITH TIME ZONE,
    packed_at TIMESTAMP WITH TIME ZONE,
    picked_up_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    cancelled_at TIMESTAMP WITH TIME ZONE,
    cancellation_reason VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Order Items (Snapshot)
CREATE TABLE order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    sku_snapshot VARCHAR(64) NOT NULL,
    product_name_snapshot VARCHAR(255) NOT NULL,
    unit_snapshot VARCHAR(50) NOT NULL,
    unit_mrp_paise BIGINT NOT NULL,
    unit_selling_price_paise BIGINT NOT NULL,
    unit_tax_paise BIGINT NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    is_picked BOOLEAN DEFAULT FALSE NOT NULL,
    picked_at TIMESTAMP WITH TIME ZONE,
    is_unavailable BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Order Status History
CREATE TABLE order_status_history (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    from_status VARCHAR(30),
    to_status VARCHAR(30) NOT NULL,
    actor_id BIGINT REFERENCES users(id),
    actor_role VARCHAR(50) NOT NULL,
    note VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Payments Table
CREATE TABLE payments (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
    payment_method VARCHAR(30) NOT NULL CHECK (payment_method IN ('SIMULATED_UPI', 'SIMULATED_CARD', 'CASH_ON_DELIVERY')),
    status VARCHAR(30) NOT NULL CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED')),
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    transaction_reference VARCHAR(100) NOT NULL UNIQUE,
    idempotency_key VARCHAR(128) UNIQUE,
    failure_reason VARCHAR(255),
    paid_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Refunds Table
CREATE TABLE refunds (
    id BIGSERIAL PRIMARY KEY,
    payment_id BIGINT NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
    refund_amount_paise BIGINT NOT NULL CHECK (refund_amount_paise > 0),
    status VARCHAR(30) NOT NULL CHECK (status IN ('INITIATED', 'SUCCESS', 'FAILED')),
    reason VARCHAR(255) NOT NULL,
    refund_reference VARCHAR(100) NOT NULL UNIQUE,
    processed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
```

### 4.5 Dispatch & OTP Verification

```sql
-- Delivery Assignments
CREATE TABLE delivery_assignments (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    partner_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status VARCHAR(30) NOT NULL CHECK (status IN ('OFFERED', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED')),
    offered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    offer_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    accepted_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    rejection_reason VARCHAR(255),
    payout_paise BIGINT DEFAULT 5000 NOT NULL CHECK (payout_paise >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Delivery OTPs (HMAC-SHA-256 Keyed Hash & Rate-Limited)
CREATE TABLE delivery_otps (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    otp_hash VARCHAR(255) NOT NULL, -- Base64 HMAC-SHA-256(serverSecret, otp || order_id || salt)
    salt VARCHAR(64) NOT NULL,
    attempts_count INT DEFAULT 0 NOT NULL CHECK (attempts_count >= 0 AND attempts_count <= 5),
    status VARCHAR(20) DEFAULT 'ACTIVE' NOT NULL CHECK (status IN ('ACTIVE', 'VERIFIED', 'LOCKED', 'EXPIRED')),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Real-time Location Updates
CREATE TABLE delivery_locations (
    id BIGSERIAL PRIMARY KEY,
    assignment_id BIGINT NOT NULL REFERENCES delivery_assignments(id) ON DELETE CASCADE,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    accuracy_meters NUMERIC(6, 2),
    bearing NUMERIC(5, 2),
    speed_mps NUMERIC(6, 2),
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
```

### 4.6 Support, Reviews & Audit

```sql
-- Support Tickets
CREATE TABLE support_tickets (
    id BIGSERIAL PRIMARY KEY,
    ticket_number VARCHAR(64) NOT NULL UNIQUE,
    customer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    order_id BIGINT REFERENCES orders(id) ON DELETE SET NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN ('ORDER_DELAYED', 'MISSING_ITEMS', 'DAMAGED_ITEMS', 'PAYMENT_ISSUE', 'OTHER')),
    description TEXT NOT NULL,
    status VARCHAR(30) DEFAULT 'OPEN' NOT NULL CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    assigned_admin_id BIGINT REFERENCES users(id),
    resolution_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Reviews
CREATE TABLE reviews (
    id BIGSERIAL PRIMARY KEY,
    customer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    product_id BIGINT REFERENCES products(id) ON DELETE CASCADE,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uq_customer_order_product UNIQUE (customer_id, order_id, product_id)
);

-- Notifications
CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    payload JSONB,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Audit Logs
CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id BIGINT REFERENCES users(id),
    actor_email VARCHAR(255),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    safe_metadata JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
```


---

## V6 Migration Additions (`V6__rider_and_admin_indexes.sql`)
- Added `idx_delivery_assignments_partner_status` on `delivery_assignments(partner_id, status)` for rider active-assignment queries.
- Added `idx_delivery_assignments_order_status` on `delivery_assignments(order_id, status)` for order-to-rider lookup.
