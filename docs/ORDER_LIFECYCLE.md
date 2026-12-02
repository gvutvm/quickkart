# QuickKart — Order Lifecycle & Delivery OTP Specification (Refined)

## 1. Complete Order State Machine Diagram

```mermaid
stateDiagram-v2
    [*] --> PLACED: Customer places order & reserves stock
    
    PLACED --> ACCEPTED: Store accepts order
    PLACED --> REJECTED: Store rejects order (Release Stock)
    PLACED --> CANCELLED: Customer cancels before acceptance / 15-min TTL Reaped (Release Stock)
    
    ACCEPTED --> PICKING: Store staff begins picking items
    ACCEPTED --> CANCELLED: Admin cancels before packing (Release Stock)

    PICKING --> PACKED: All items verified and packed
    PICKING --> CANCELLED: Admin cancels (Release Stock)

    PACKED --> READY_FOR_PICKUP: Pickup token generated; Partner allocated
    
    READY_FOR_PICKUP --> PICKED_UP: Partner presents pickup token; Store confirms handover (Deduct Stock)
    READY_FOR_PICKUP --> CANCELLED: Admin cancels before handover (Release Stock)

    PICKED_UP --> OUT_FOR_DELIVERY: Partner departs store towards customer
    
    OUT_FOR_DELIVERY --> DELIVERED: Customer 6-digit OTP verified by backend
    OUT_FOR_DELIVERY --> DELIVERY_FAILED: Customer unreachable / 3 failed OTP attempts

    DELIVERY_FAILED --> RETURNED: Partner returns goods to store (Restock)
    
    DELIVERED --> [*]
    CANCELLED --> [*]
    REJECTED --> [*]
    RETURNED --> [*]
```

---

## 2. Rigorous Delivery Handover OTP Security Protocol

To guarantee physical delivery verification and prevent fraudulent claims or replay attacks:

### 2.1 OTP Generation & Expiry
- **Entropy & Format:** 6-digit numerical string (`000000`–`999999`) generated using Java `SecureRandom` ($10^6$ combinations).
- **Trigger:** Generated automatically when an order transitions to `OUT_FOR_DELIVERY`.
- **TTL (Expiry):** Strictly valid for **20 minutes** from generation (`expires_at = NOW() + INTERVAL '20 minutes'`).
- **Customer Exposure:** Visible **only** on the authenticated customer's active order tracking screen in the Customer Android App. Delivery partners and store staff never receive or see this OTP.

### 2.2 Secure Storage & Keyed HMAC-SHA-256 Verification
- **Threat Model & Cryptographic Keying:** 
  A 6-digit numeric OTP has a small search space ($10^6$ combinations from `000000` to `999999`). Plain or salted SHA-256 is vulnerable to offline dictionary/rainbow table attacks if the database is compromised, as an attacker can compute 1,000,000 hashes in under 20 milliseconds.
  To eliminate this vulnerability, QuickKart uses **keyed HMAC-SHA-256** with an independent server-side secret (`SECURITY_OTP_HMAC_SECRET`) injected via environment variables:
  $$\text{Hash} = \text{Base64}\left(\text{HMAC-SHA256}\left(K_{server}, \text{OTP} \parallel \text{orderId} \parallel \text{salt}\right)\right)$$
  Stored in `delivery_otps.otp_hash` with a cryptographically generated 32-byte hexadecimal `salt`. An attacker with database access cannot verify candidate OTPs without the server-side key $K_{server}$.
- **Constant-Time Atomic Verification:**
  When delivery partner submits the OTP via `POST /api/v1/orders/{id}/delivery-otp/verify`:
  1. The backend acquires an exclusive row lock: `SELECT * FROM delivery_otps WHERE order_id = :id FOR UPDATE;`
  2. Checks `status = 'ACTIVE'` and `expires_at > CURRENT_TIMESTAMP`. If expired, marks `status = 'EXPIRED'` and returns `400 Bad Request`.
  3. Verifies `attempts_count < 3`. If `attempts_count >= 3`, marks `status = 'LOCKED'` and returns `429 Too Many Requests`.
  4. Computes candidate HMAC-SHA-256 hash using $K_{server}$ and stored `salt`.
  5. Compares candidate hash with stored hash using constant-time comparison (`MessageDigest.isEqual`) to prevent timing side-channel attacks.
  6. **If Match:**
     - Marks `status = 'VERIFIED'`, sets `verified_at = CURRENT_TIMESTAMP`.
     - Advances order status to `DELIVERED` and marks payment `SUCCESS` in the same atomic transaction.
     - Finalizes inventory deduction (`on_hand -= qty, reserved -= qty`).
     - Sets partner profile `is_busy = FALSE`.
     - Returns `200 OK`.
  7. **If Mismatch:**
     - Increments `attempts_count = attempts_count + 1`.
     - If new count reaches 3, locks OTP (`status = 'LOCKED'`).
     - Returns `400 Bad Request` with remaining attempts counter (`"Attempts remaining: " + (3 - attempts)`).

### 2.3 Replay Prevention & Single-Use Enforcement
- Once `verified_at` is set, subsequent attempts immediately fail with HTTP `409 Conflict` (`OTP_ALREADY_VERIFIED`).
- The OTP is single-use and cannot be replayed or reused for any other order.

---

## 3. Order State Transition Permissibility Matrix

| From State | To State | Permitted Actor | Conditions & Validations | Side Effects & Actions |
| :--- | :--- | :--- | :--- | :--- |
| `[START]` | `PLACED` | Customer | Serviceable store found; basket stock available. | Stock atomically reserved; 15-min TTL timer initiated. |
| `PLACED` | `ACCEPTED` | Store Manager | Store online and operating. | Acceptance timestamp logged; order routed to picking queue. |
| `PLACED` | `REJECTED` | Store Manager | Store cannot fulfill (deficit/power issue). | Reserved stock released; Payment refunded; Customer notified. |
| `PLACED` | `CANCELLED` | Customer / Reaper | Customer cancels within 60s OR 15-min TTL expires. | Reserved stock released; Payment cancelled. |
| `ACCEPTED` | `PICKING` | Store Staff | Staff claims order. | Picking timestamp logged; Items sorted by aisle/shelf. |
| `PICKING` | `PACKED` | Store Staff | 100% of order lines verified/picked. | Packed timestamp logged; Pickup token generated. |
| `PACKED` | `READY_FOR_PICKUP` | System / Store | Order bagged and sealed. | Dispatch Partner Allocation algorithm triggered. |
| `READY_FOR_PICKUP` | `PICKED_UP` | Store Staff | Partner presents valid 4-character pickup token. | Physical stock deducted (`on_hand -= qty, reserved -= qty`). |
| `PICKED_UP` | `OUT_FOR_DELIVERY` | Delivery Partner | Partner marks departure from store. | 6-digit OTP generated & sent to Customer; Location polling starts. |
| `OUT_FOR_DELIVERY` | `DELIVERED` | Delivery Partner | Valid customer OTP verified server-side. | Order completed; Partner earning credited; State finalized. |
| `OUT_FOR_DELIVERY` | `DELIVERY_FAILED` | Delivery Partner | Customer unreachable / 3 invalid OTP attempts. | Support alerted; Return delivery initiated. |
| `DELIVERY_FAILED` | `RETURNED` | Store Manager | Goods returned to originating dark store. | Goods inspected; Inventory restocked (`on_hand += qty`). |
