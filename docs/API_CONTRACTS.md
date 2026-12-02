# QuickKart — API Contracts Specification (Refined)

## 1. Global API Conventions

- **Base URL:** `https://api.quickkart.internal/api/v1` (local: `http://localhost:8080/api/v1`)
- **Protocol:** HTTP/1.1 and HTTP/2 over TLS, JSON payload encoding (`Content-Type: application/json`).
- **Date/Time:** ISO-8601 UTC format, e.g. `2026-11-26T10:15:30Z`.
- **Monetary Values:** All prices, discounts, fees, and taxes are represented in **paise as 64-bit integers (`BIGINT`)** (1 INR = 100 paise).
- **Idempotency:** Mutating operations (`POST /orders`, `POST /payments/simulate`, `POST /cart/items`) accept the header `Idempotency-Key: <UUID>` to prevent duplicate actions.
- **Authentication:** Bearer token authorization header: `Authorization: Bearer <JWT_ACCESS_TOKEN>`.
- **Primary Transport:** High-reliability REST endpoints with polling for active state updates in MVP.

---

## 2. Standard Envelopes & Error Response Format

### 2.1 Standard Success Envelope
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation completed successfully"
}
```

### 2.2 Standard Paginated Envelope
```json
{
  "success": true,
  "data": [ ... ],
  "pagination": {
    "page": 0,
    "size": 20,
    "totalElements": 150,
    "totalPages": 8,
    "isLast": false
  }
}
```

### 2.3 Standard Error Envelope
```json
{
  "timestamp": "2026-11-26T10:15:30Z",
  "status": 409,
  "code": "INSUFFICIENT_STOCK",
  "message": "One or more items are no longer available in the requested quantity.",
  "path": "/api/v1/orders",
  "details": [
    {
      "field": "cartItems[2].quantity",
      "issue": "Requested 3, available 1 for product SKU 'MILK-AMUL-500'"
    }
  ]
}
```

---

## 3. Authentication & Identity Endpoints (`/auth`)

### 3.1 Register Customer
- **Endpoint:** `POST /api/v1/auth/register`
- **Access:** Public
- **Request Body:**
```json
{
  "fullName": "Gautam Sharma",
  "phoneNumber": "+919876543210",
  "email": "gautam@example.com",
  "password": "SecurePassword123!"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "userId": 101,
    "fullName": "Gautam Sharma",
    "phoneNumber": "+919876543210",
    "email": "gautam@example.com",
    "roles": ["ROLE_CUSTOMER"],
    "accessToken": "eyJhbGciOi...",
    "refreshToken": "7c8e9b..."
  }
}
```

### 3.2 Login
- **Endpoint:** `POST /api/v1/auth/login`
- **Access:** Public
- **Request Body:**
```json
{
  "identifier": "+919876543210",
  "password": "SecurePassword123!"
}
```
- **Response (200 OK):** Same token envelope as Register.

### 3.3 Refresh Token (with Rotation)
- **Endpoint:** `POST /api/v1/auth/refresh`
- **Access:** Public (Requires valid Refresh Token)
- **Request Body:** `{"refreshToken": "7c8e9b..."}`
- **Response (200 OK):** New `accessToken` and rotated `refreshToken`.

---

## 4. Customer & Serviceability Endpoints

### 4.1 Check Serviceability & Select Dark Store
- **Endpoint:** `GET /api/v1/serviceability?latitude=12.9716&longitude=77.5946`
- **Access:** Public / Authenticated

### 4.2 Customer Address Management
- `GET /api/v1/customer/addresses` (List saved addresses)
- `POST /api/v1/customer/addresses` (Add new address)
- `PATCH /api/v1/customer/addresses/{id}` (Update address)
- `DELETE /api/v1/customer/addresses/{id}` (Remove address)

---

## 5. Catalogue Endpoints

### 5.1 List Categories
- **Endpoint:** `GET /api/v1/catalogue/categories`
- **Access:** Public

### 5.2 Browse Store Catalogue
- **Endpoint:** `GET /api/v1/catalogue/products?storeId=1&categoryId=2&search=milk&page=0&size=20`
- **Access:** Public

---

## 6. Cart, Checkout & Orders Endpoints

### 6.1 View Active Cart
- **Endpoint:** `GET /api/v1/cart`
- **Access:** `ROLE_CUSTOMER`

### 6.2 Add / Update Cart Item
- **Endpoint:** `POST /api/v1/cart/items`
- **Request Body:** `{"productId": 15, "quantity": 2}`

### 6.3 Calculate Checkout Quote
- **Endpoint:** `POST /api/v1/checkout/quote`
- **Access:** `ROLE_CUSTOMER`
- **Request Body:** `{"addressId": 10, "couponCode": "WELCOME50"}`

### 6.4 Place Order (Idempotent)
- **Endpoint:** `POST /api/v1/orders`
- **Headers:** `Idempotency-Key: <UUID>`
- **Request Body:** `{"addressId": 10, "paymentMethod": "SIMULATED_UPI", "couponCode": "WELCOME50"}`

### 6.5 Customer Active Order Polling & Delivery OTP
- **Endpoint:** `GET /api/v1/orders/{id}`
  - **Access:** `ROLE_CUSTOMER` (own order) or `ROLE_ADMIN`
  - Returns order status, financial breakdown, timestamps, and when `status == 'OUT_FOR_DELIVERY'`, returns the plaintext 6-digit `deliveryOtp`.
- **Endpoint:** `POST /api/v1/orders/{id}/delivery-otp/verify`
  - **Access:** `ROLE_DELIVERY_PARTNER`
  - **Request Body:** `{"otp": "489201"}`
  - **Response (200 OK):** `{"success": true, "status": "DELIVERED"}`
  - **Response (400 Bad Request):** `{"success": false, "code": "INVALID_OTP", "message": "Incorrect OTP. 2 attempts remaining."}`
  - **Response (429 Too Many Requests):** `{"success": false, "code": "OTP_LOCKED", "message": "Maximum OTP verification attempts exceeded."}`

---

## 7. Store Fulfilment Endpoints (`/store-manager`)

- **Role Required:** `ROLE_STORE_MANAGER` (Scoped strictly to assigned store).
- `GET /api/v1/store-manager/overview`: Current counts of new, picking, and packed orders.
- `GET /api/v1/store-manager/orders?status=PLACED`: Active order queue for polling.
- `POST /api/v1/store-manager/orders/{id}/accept`: Accept order (`PLACED` -> `ACCEPTED`).
- `POST /api/v1/store-manager/orders/{id}/reject`: Reject order and release stock (`PLACED` -> `REJECTED`).
- `POST /api/v1/store-manager/orders/{id}/start-picking`: Begin item collection (`ACCEPTED` -> `PICKING`).
- `POST /api/v1/store-manager/orders/{id}/items/{itemId}/pick`: Mark single item verified.
- `POST /api/v1/store-manager/orders/{id}/pack`: Seal order bag and generate 4-character pickup token (`PACKED` -> `READY_FOR_PICKUP`).
- `GET /api/v1/store-manager/inventory`: View store inventory levels and low-stock alerts.
- `POST /api/v1/store-manager/inventory/adjustments`: Stock corrections with mandatory audit reasons.

---

## 8. Delivery Partner Endpoints (`/delivery`)

- **Role Required:** `ROLE_DELIVERY_PARTNER`.
- `PATCH /api/v1/delivery/availability`: `{"isOnline": true}`.
- `GET /api/v1/delivery/assignments/active`: Polls for offered or currently executing delivery assignment.
- `POST /api/v1/delivery/assignments/{id}/accept`: Accept offered assignment within 30 seconds.
- `POST /api/v1/delivery/assignments/{id}/reject`: Reject offered assignment.
- `POST /api/v1/delivery/assignments/{id}/pickup`: Present store pickup token to confirm order collection (`READY_FOR_PICKUP` -> `PICKED_UP`).
- `POST /api/v1/delivery/assignments/{id}/out-for-delivery`: Mark departure towards customer.
- `POST /api/v1/delivery/location`: Periodic GPS update `{"latitude": 12.9716, "longitude": 77.5946, "bearing": 180.5, "speedMps": 5.2}`.
- `GET /api/v1/delivery/earnings`: Daily/weekly earnings summary.

---

## 9. Admin Platform Endpoints (`/admin`)

- **Role Required:** `ROLE_ADMIN`.
- `GET /api/v1/admin/overview`: Platform KPIs (Gross sales, active orders, fleet status).
- `GET /api/v1/admin/orders`: Global order browser with multi-filter query params.
- `POST /api/v1/admin/orders/{id}/cancel`: Privileged cancellation and automatic refund trigger.
- `CRUD /api/v1/admin/stores`: Manage store locations, polygons, and operating hours.
- `CRUD /api/v1/admin/products`: Global catalogue and SKU master management.
- `CRUD /api/v1/admin/coupons`: Promotion management.
- `GET /api/v1/admin/audit-logs`: Immutable system audit trail.
- `GET /api/v1/admin/analytics`: Aggregated fulfilment and delivery performance metrics.


---

## 10. Rider Endpoints (`/api/v1/rider`)

- **Role Required:** `ROLE_DELIVERY_PARTNER` or `ROLE_RIDER`.
- `PATCH /api/v1/rider/availability`: `{"isOnline": true}`
- `POST /api/v1/rider/location`: `{"latitude": 12.9716, "longitude": 77.5946}`
- `GET /api/v1/rider/assignments/active`: Lists `OFFERED` / `ACCEPTED` assignments for the authenticated rider.
- `POST /api/v1/rider/assignments/{id}/accept`: Accepts an offered assignment (`OFFERED` → `ACCEPTED`).
- `POST /api/v1/rider/assignments/{id}/pickup`: Confirms store pickup (`READY_FOR_PICKUP` → `PICKED_UP`).
- `POST /api/v1/rider/assignments/{id}/out-for-delivery`: Marks departure (`PICKED_UP` → `OUT_FOR_DELIVERY`).
- `POST /api/v1/rider/assignments/{id}/deliver`: Marks delivery complete (`OUT_FOR_DELIVERY` → `DELIVERED`, completes assignment).

---

## 11. Admin Endpoints (`/api/v1/admin`)

- **Role Required:** `ROLE_ADMIN`.
- `GET /api/v1/admin/overview`: Platform KPIs (`totalOrders`, `activeStores`, `activeProducts`, `totalRiders`, `grossRevenuePaise`).
- `GET /api/v1/admin/orders?status=...&storeId=...`: System-wide order overview.
- `GET /api/v1/admin/stores`, `POST /api/v1/admin/stores`: Store management.
- `GET /api/v1/admin/categories`, `POST /api/v1/admin/categories`: Category management.
- `GET /api/v1/admin/products`, `POST /api/v1/admin/products`: Product management.
- `GET /api/v1/admin/inventory?storeId=...`, `PUT /api/v1/admin/inventory`: Store inventory management.
- `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/{id}/status`: User & rider status management.
- `GET /api/v1/admin/coupons`, `POST /api/v1/admin/coupons`: Coupon management.
