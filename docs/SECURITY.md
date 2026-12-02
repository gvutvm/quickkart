# QuickKart — Security, Privacy & Compliance Architecture (Refined)

## 1. Authentication & Session Security

### 1.1 Password Hashing & Credential Storage
- Passwords are encrypted using **BCrypt** with an adaptive work factor of 12 rounds.
- Plaintext passwords and hashed values are never logged, serialized into error messages, or returned across API responses.
- No real banking credentials, credit/debit card numbers, CVVs, or UPI PINs are ever collected or stored. All payments operate in explicit simulation mode.

### 1.2 JWT Token Lifecycle & Revocation
- **Access Tokens:** Signed with HMAC-SHA256 (`HS256`), containing subject (`userId`), phone, email, and authorities (`roles`). Validity is capped at **15 minutes**.
- **Refresh Tokens:** Cryptographically random 256-bit UUID strings stored in the database with a **7-day expiration**.
- **Refresh Token Rotation:** Every refresh invocation revokes the old refresh token and issues a new pair, detecting and mitigating token theft.
- **Revocation / Logout:** Explicit logout immediately deletes/invalidates the refresh token in the database.

---

## 2. Consolidated Authorization & Endpoint Matrix

Method-level security (`@PreAuthorize`) enforces strict role boundaries across the 4 core roles:

| Endpoint Pattern | `ROLE_CUSTOMER` | `ROLE_DELIVERY_PARTNER` | `ROLE_STORE_MANAGER` | `ROLE_ADMIN` |
| :--- | :---: | :---: | :---: | :---: |
| `/api/v1/auth/**` | Public / Self | Public / Self | Public / Self | Public / Self |
| `/api/v1/customer/**` | Allowed (Own) | Denied | Denied | Allowed |
| `/api/v1/cart/**` | Allowed (Own) | Denied | Denied | Denied |
| `/api/v1/orders` (Create) | Allowed | Denied | Denied | Denied |
| `/api/v1/orders/{id}` (View) | Allowed (Own) | Denied | Denied | Allowed |
| `/api/v1/orders/{id}/delivery-otp/verify` | Denied | Allowed (Assigned) | Denied | Denied |
| `/api/v1/store-manager/**` | Denied | Denied | Allowed (Assigned Store) | Allowed |
| `/api/v1/delivery/**` | Denied | Allowed (Self) | Denied | Allowed |
| `/api/v1/admin/**` | Denied | Denied | Denied | Allowed |

---

## 3. Delivery Handover OTP Security Protocol

- **Format & Entropy:** 6-digit cryptographically secure numerical token generated via `SecureRandom` ($10^6$ combinations) upon transition to `OUT_FOR_DELIVERY`.
- **TTL:** Strictly 20 minutes (`expires_at = placed_at + 20 minutes`).
- **Cryptographic Keying (HMAC-SHA-256):** 
  Because 6-digit numeric codes can be dictionary-attacked in < 20ms if hashes are unsalted or unkeyed, QuickKart uses **keyed HMAC-SHA-256** with an independent server-side secret (`SECURITY_OTP_HMAC_SECRET`) and a unique 32-byte salt per OTP:
  $$\text{Hash} = \text{Base64}\left(\text{HMAC-SHA256}\left(K_{server}, \text{OTP} \parallel \text{orderId} \parallel \text{salt}\right)\right)$$
  Plaintext is never stored in the database and never exposed in logs or partner endpoints.
- **Constant-Time Verification:** Verification uses `MessageDigest.isEqual` to prevent timing attacks.
- **Rate-Limiting & Locking:**
  - Maximum 3 verification attempts permitted per order.
  - If 3 failed attempts occur, the OTP record moves to `LOCKED` state.
  - Subsequent requests are rejected with HTTP `429 Too Many Requests`.
- **Single-Use Guarantee:** Upon first successful match, `verified_at` timestamp is written in the same transaction as order status `DELIVERED`. Replaying the OTP returns HTTP `409 Conflict`.

---

## 4. Privacy & Location Safeguards

- **Partner Location Privacy:** GPS coordinates are accepted and recorded **strictly** while status is `ONLINE` or actively executing an order (`OUT_FOR_DELIVERY`).
- When partner toggles `OFFLINE`, location transmission halts immediately.
- **Customer Masking:** Customer phone numbers and addresses are visible to delivery partners only while an active assignment is `OUT_FOR_DELIVERY`. Once delivered or cancelled, partner access to customer coordinates is revoked.

---

## 5. Audit Logging Architecture

An immutable, append-only `audit_logs` table records every sensitive operational interaction:
- Price and tax adjustments.
- Inventory damage and write-off adjustments.
- User account suspensions.
- Privileged order cancellations and refund approvals.
- Delivery partner reassignments.
