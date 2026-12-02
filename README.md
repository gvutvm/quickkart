# Quick-Commerce Platform --- Master Project Specification

> **Project type:** 8-credit B.Tech major project\
> **Working name:** QuickKart (renameable)\
> **Product reference:** A quick-commerce platform inspired by the
> operational model of Blinkit/Zepto. This is an original academic
> implementation, not a copy of their branding, assets, or proprietary
> systems.\
> **Architecture:** 2 Android applications + 2 web applications + 1
> shared backend\
> **Primary objective:** Build a complete, integrated, demonstrable
> quick-commerce ecosystem---not four disconnected UI prototypes.

------------------------------------------------------------------------

## 0. Project implementation instructions

Treat this document as the **master product requirements document and
implementation contract**.

1.  First inspect the existing repository and identify its current
    structure, framework choices, and working features. Do not overwrite
    or delete working code without a clear reason.
2.  Before substantial implementation, create:
    -   `docs/IMPLEMENTATION_PLAN.md`
    -   `docs/ARCHITECTURE.md`
    -   `docs/DATABASE_SCHEMA.md`
    -   `docs/API_CONTRACT.md`
    -   `docs/TEST_PLAN.md`
    -   `docs/DECISIONS.md`
3.  Implement the system in small, verifiable milestones. After each
    milestone, run the relevant tests, fix errors, and update
    `docs/IMPLEMENTATION_PLAN.md`.
4.  Do not create fake functionality. Every visible button, form,
    filter, status action, and navigation item must work or be clearly
    labelled as unavailable/not implemented.
5.  Do not use hard-coded mock data as the production data source. Seed
    data is allowed for local development and demos, but applications
    must call the shared backend.
6.  Do not put secrets, API keys, signing keys, or credentials in source
    control. Provide `.env.example` files and document setup.
7.  Prefer a **modular monolith** over microservices. Keep clear module
    boundaries, but avoid unnecessary distributed infrastructure.
8.  If a requirement is ambiguous, choose the simplest robust
    implementation, document the assumption in `docs/DECISIONS.md`, and
    continue. Ask the user only when a decision genuinely blocks
    implementation.
9.  Keep the system runnable locally with documented commands. Do not
    claim a feature is complete until it has been implemented and
    tested.
10. Prioritize a working end-to-end vertical slice before adding
    advanced features or polishing secondary screens.

### Required final deliverables

-   Two working Android apps:
    1.  Customer app
    2.  Delivery Partner app
-   Two working responsive web apps:
    1.  Admin dashboard
    2.  Store Manager dashboard
-   One shared backend API.
-   One relational database.
-   Seed data and demo accounts.
-   API documentation.
-   Automated tests for critical business rules.
-   Native local setup (PostgreSQL 19 native on Windows) with optional Docker Compose configuration.
-   A project report package: architecture, ER diagram, use cases,
    sequence diagrams, testing results, limitations, and future scope.

------------------------------------------------------------------------

# 1. Product overview

Build a multi-store quick-commerce platform that allows customers to
order groceries and daily essentials from nearby fulfilment stores.
Store staff process and pack orders. Delivery partners collect packed
orders and deliver them to customers. Administrators manage the entire
platform.

The platform must support the complete order lifecycle:

**Customer browses → selects address → platform finds serviceable store
→ customer adds items → stock is reserved → order is placed → store
accepts and picks → store packs → delivery partner is assigned → partner
picks up → partner navigates/delivers → customer verifies delivery →
order is completed.**

The system must maintain consistent order state, inventory, payment
state, and audit history across all four clients.

## 1.1 Applications and user roles

  -----------------------------------------------------------------------
  Client                  Main users              Purpose
  ----------------------- ----------------------- -----------------------
  Customer Android app    Customers               Discover products,
                                                  shop, pay, track and
                                                  manage orders

  Delivery Partner        Delivery partners       Go online, receive
  Android app                                     assignments, collect
                                                  and deliver orders

  Admin web app           Super admin /           Configure and monitor
                          operations / catalogue  the platform
                          / support roles         

  Store Manager web app   Store managers / store  Process orders and
                          staff                   manage store inventory
  -----------------------------------------------------------------------

All clients communicate with the **same backend**. There must not be
separate databases or duplicated business logic per application.

## 1.2 Core operating assumptions

-   The first release is a **single-city academic demonstration**, but
    the data model must support multiple cities and stores.
-   Each store has its own inventory.
-   A customer order is fulfilled by one selected store in the MVP.
    Multi-store basket splitting is out of scope for the first release.
-   Delivery timing is an estimate, not a promise of real 10-minute
    delivery.
-   Use simulated payment by default. A real payment gateway may be
    added only in sandbox/test mode and only when credentials are
    supplied.
-   Use simulated/demo GPS coordinates when a physical device or map key
    is unavailable.
-   Do not store real card details, UPI PINs, or other sensitive payment
    credentials.
-   Customers must be able to see clear prices, fees, taxes, discounts,
    and final payable amount before confirming an order.

------------------------------------------------------------------------

# 2. Recommended technology stack

Use the following stack unless the existing repository makes a strong
case for an equivalent alternative. Record any deviation in
`docs/DECISIONS.md`.

## 2.1 Android applications

-   **Language:** Kotlin
-   **UI:** Jetpack Compose + Material 3
-   **Architecture:** MVVM with repository pattern
-   **Async/state:** Kotlin Coroutines and Flow
-   **Networking:** Retrofit + OkHttp
-   **Serialization:** Kotlinx Serialization or Moshi
-   **Local persistence:** Room / DataStore where appropriate
-   **Push notifications:** Firebase Cloud Messaging (FCM), with a local
    in-app notification fallback for development
-   **Location:** Fused Location Provider where available
-   **Maps:** Google Maps SDK or OpenStreetMap-compatible solution; app
    must still run in demo mode without a map API key.

## 2.2 Web applications

-   **Framework:** React + TypeScript
-   **Build tool:** Vite
-   **Styling:** Tailwind CSS
-   **Components:** A consistent accessible component system
    (e.g. shadcn/ui)
-   **Routing:** React Router
-   **Server state:** TanStack Query
-   **Forms and validation:** React Hook Form + Zod
-   **Charts:** Recharts
-   **Tables:** TanStack Table where useful

The Admin and Store Manager sites may share a frontend component
library, but they must have distinct role-appropriate routes,
navigation, permissions, and dashboards.

## 2.3 Backend

-   **Language/framework:** Java + Spring Boot
-   **Build:** Gradle or Maven (choose one and use it consistently)
-   **Security:** Spring Security + JWT access/refresh tokens
-   **Persistence:** Spring Data JPA / Hibernate
-   **Validation:** Jakarta Bean Validation
-   **API style:** REST, versioned under `/api/v1`
-   **Real-time:** WebSocket or Server-Sent Events for order/location
    updates
-   **API docs:** OpenAPI / Swagger UI
-   **Background tasks:** Spring scheduling initially; add a queue only
    if needed.

## 2.4 Data and infrastructure

-   **Primary database:** PostgreSQL
-   **Cache / temporary state:** Redis (optional in first milestone; do
    not make local startup dependent on it unless implemented)
-   **Images:** Local development storage or an S3-compatible object
    storage abstraction
-   **Database / Containerization:** PostgreSQL 19 running natively on Windows; Docker + Docker Compose is deferred and optional.
-   **Version control:** Git
-   **Testing:** JUnit 5, Mockito, Spring Boot Test, Testcontainers
    where practical; Android unit/UI tests; Vitest/React Testing Library
    and Playwright for web flows.

------------------------------------------------------------------------

# 3. System architecture

Use a modular monolith with clear domain modules.

``` text
                         ┌─────────────────────────┐
                         │       PostgreSQL        │
                         └────────────┬────────────┘
                                      │
┌──────────────────┐                  │              ┌────────────────────┐
│ Customer Android │──┐               │              │ Admin Web          │
└──────────────────┘  │               │              └─────────┬──────────┘
                      ├── HTTPS REST ──▼────────────────────────┤
┌──────────────────┐  │       ┌──────────────────────┐           │
│ Delivery Android │──┼──────▶│ Spring Boot Backend │◀──────────┘
└──────────────────┘  │       │      /api/v1         │
                      │       │                      │
┌──────────────────┐  │       │ Auth & Users         │
│ Store Manager Web│──┘       │ Catalogue            │
└──────────────────┘          │ Stores & Inventory   │
                              │ Cart & Pricing        │
                              │ Orders & Payments     │
                              │ Fulfilment            │
                              │ Dispatch & Delivery   │
                              │ Notifications         │
                              │ Analytics & Audit     │
                              └──────────┬───────────┘
                                         │
                              ┌──────────▼───────────┐
                              │ Redis / FCM / Maps   │
                              │ optional integrations│
                              └──────────────────────┘
```

### Architectural rules

-   All business rules live in the backend, not only in client
    applications.
-   Validate permissions on the backend for every protected operation.
-   Never trust prices, discounts, stock, role, order ownership, or
    delivery assignment sent by a client.
-   Use database transactions for order placement, inventory
    reservation, payment state changes, and order completion.
-   Use optimistic or pessimistic locking / atomic SQL updates to
    prevent overselling.
-   Use idempotency keys for operations that may be retried, especially
    order creation and payment callbacks.
-   Keep order status transitions explicit and validated.
-   Use UTC timestamps in storage and return ISO-8601 timestamps.
    Display local time in the clients.
-   Store money as integer minor units (paise) or `NUMERIC`, never
    floating point. Be consistent across backend and clients.
-   Use pagination for potentially large lists.
-   Return structured, consistent API errors.
-   Log operational events without logging passwords, tokens, or payment
    secrets.

------------------------------------------------------------------------

# 4. Detailed application requirements

# 4A. Customer Android application

## Navigation structure

Suggested bottom navigation: - Home - Categories - Search - Orders -
Account

Cart should be persistently accessible from the shopping experience.

## Features and screens

### A. Authentication and onboarding

-   Splash screen and onboarding.
-   Register/login using phone number or email.
-   For local development, provide a clearly marked demo OTP flow. Do
    not pretend to send real SMS unless an SMS provider is configured.
-   JWT session handling and logout.
-   Profile: name, phone/email, profile image optional.

### B. Location and serviceability

-   Request location permission only when needed and explain why.
-   Allow manual address entry and saved addresses.
-   Support address label (Home, Work, Other), landmark, pincode,
    latitude, longitude.
-   Check whether the address is serviceable.
-   Show a useful message if no store serves the selected address.
-   Allow switching saved addresses.

### C. Home and discovery

-   Search bar.
-   Category tiles.
-   Promotional banners.
-   Featured products and frequently bought products.
-   Store/delivery estimate based on serviceability and operating
    conditions.
-   Loading, empty, offline, and error states.

### D. Catalogue and product detail

-   Browse categories and products.
-   Product image, name, unit/pack size, description, price, discount,
    availability.
-   Search by product name and category.
-   Filters: category, price range, availability.
-   Sorting: relevance, price low-to-high, price high-to-low.
-   Product detail screen.
-   Do not display products as available merely because they exist in
    the global catalogue; check the selected store's stock.

### E. Cart and checkout

-   Add/remove items and change quantity.
-   Validate stock and price again on the server at checkout.
-   Display subtotal, item discounts, coupon discount, delivery fee,
    platform fee if applicable, taxes, and total.
-   Apply/remove coupon.
-   Handle unavailable or changed-price items explicitly.
-   Confirm selected address and payment method.
-   Place order with idempotency protection.
-   Do not create duplicate orders on repeated taps or network retries.

### F. Payments

-   MVP payment methods: Cash on Delivery (if enabled) and simulated
    online payment.
-   Payment states: `PENDING`, `SUCCESS`, `FAILED`, `REFUNDED`,
    `PARTIALLY_REFUNDED`.
-   Provide a sandbox/demo payment result screen.
-   Never collect or store card numbers, CVV, UPI PIN, or banking
    passwords.
-   Keep payment status separate from order status.

### G. Order tracking

-   Order history and order detail.
-   Show a timeline of status changes.
-   Show assigned delivery partner details only when assignment occurs.
-   Display live or periodically refreshed location when available and
    consented to.
-   Show estimated delivery time as an estimate.
-   Handle cancelled, delayed, failed, and returned orders.
-   Customer delivery verification using an OTP generated by the
    backend.

### H. Account, support and feedback

-   Manage profile and addresses.
-   View past orders and reorder.
-   Request cancellation according to order state and policy.
-   Create support tickets with category, description, order reference,
    and status.
-   Rate completed orders and products.
-   View invoices/receipts.

## Customer app acceptance criteria

-   A customer can register/login, set a serviceable address, browse
    products, add items to cart, place an order, and view its status.
-   The app cannot order unavailable stock.
-   The server calculates final prices.
-   A customer cannot view another customer's orders.
-   Duplicate taps/retries do not create duplicate orders.
-   Customer can see meaningful error and empty states.

------------------------------------------------------------------------

# 4B. Delivery Partner Android application

## Navigation structure

Suggested bottom navigation: - Home - Tasks - Earnings - Profile

## Features and screens

### A. Authentication and profile

-   Secure delivery partner login.
-   Profile and contact details.
-   Admin-controlled account status: active, suspended, pending
    verification.
-   Vehicle type and optional vehicle identifier.
-   Do not collect unnecessary identity documents in the academic MVP.

### B. Availability

-   Online/offline toggle.
-   Show current status and last location update.
-   Ask for location permission when going online.
-   Explain background location use clearly.
-   Do not track a partner when offline.

### C. Delivery assignments

-   Receive new assignment notification.
-   Show order ID, pickup store, approximate distance, and expected
    payout.
-   Accept/reject within a configurable time window.
-   Assignment must be atomic: one order cannot be assigned to multiple
    partners.
-   If rejected or timed out, return the order to the dispatch queue.
-   Show active task and task history.

### D. Pickup workflow

-   Show store details and navigation link.
-   Confirm arrival at store.
-   Verify order using pickup code/QR or backend-generated pickup token.
-   Confirm pickup only after store has marked the order ready.
-   Prevent pickup of the wrong order.

### E. Delivery workflow

-   Show customer delivery address and navigation.
-   Update location while actively delivering, subject to OS permission
    and battery constraints.
-   Allow status updates: arrived, delivery attempted, delivered.
-   Customer confirms receipt using delivery OTP.
-   Do not allow partner to mark an order delivered without successful
    server-side verification, except an admin-authorized exception
    workflow.
-   Provide failed delivery reasons and escalation to support.

### F. Earnings and history

-   Completed deliveries.
-   Per-delivery earning calculation (demo rules configurable).
-   Daily/weekly summary.
-   Delivery history and status.
-   No real payout integration required for MVP.

### G. Safety and support

-   Emergency/support contact screen (demo contact configuration).
-   Report an issue with order.
-   Pause/stop accepting new assignments.
-   Clear location permission and tracking indicators.

## Delivery app acceptance criteria

-   Partner can go online/offline.
-   Partner receives only eligible assignments.
-   A partner cannot accept an already assigned order.
-   Pickup and delivery steps are validated by the backend.
-   Delivery OTP is verified server-side.
-   Location is not collected while offline.
-   Partner cannot access customer payment credentials or unrelated
    customer data.

------------------------------------------------------------------------

# 4C. Admin web dashboard

## Roles and permissions

Implement role-based access control. Suggested roles:

-   `SUPER_ADMIN`: all platform permissions.
-   `OPERATIONS_ADMIN`: stores, orders, dispatch, service zones.
-   `CATALOGUE_ADMIN`: products, categories, pricing, promotions.
-   `SUPPORT_AGENT`: support tickets and permitted order actions.
-   `ANALYST`: read-only analytics.

Use backend permission checks, not just hidden frontend navigation.

## Main navigation

-   Overview
-   Orders
-   Customers
-   Delivery Partners
-   Stores
-   Products
-   Categories
-   Inventory overview
-   Promotions and coupons
-   Service zones
-   Support tickets
-   Analytics
-   Audit logs
-   Settings

## Dashboard overview

-   Orders today.
-   Gross sales / net sales clearly distinguished.
-   Average order value.
-   Active customers.
-   Active delivery partners.
-   Orders awaiting fulfilment.
-   Orders in delivery.
-   Cancellation/refund counts.
-   Low-stock and out-of-stock alerts.
-   Charts with date range and store filters.

## Store management

-   Create/edit/deactivate stores.
-   Store name, address, coordinates, pincode, service radius/polygon,
    opening hours.
-   Store manager assignment.
-   Store operating status.
-   View store-specific inventory and order performance.

## Catalogue management

-   Create/edit/archive products.
-   Categories and subcategories.
-   SKU, barcode, name, description, unit/pack size, image, tax
    category.
-   Global catalogue price and store-specific selling price if required.
-   Product activation/deactivation.
-   Bulk import via CSV is a useful enhancement, not a prerequisite for
    the first vertical slice.

## Order operations

-   Search/filter orders by ID, customer, store, date, status.
-   View complete order details and event timeline.
-   Cancel according to permitted state transitions.
-   Initiate simulated refund.
-   Reassign delivery partner with audit record.
-   View fulfilment and delivery delays.

## Customer and partner management

-   View accounts and account status.
-   Activate/suspend accounts with reason and audit record.
-   View customer order history with appropriate permissions.
-   View delivery partner availability, active task, completed tasks and
    performance.

## Promotions and configuration

-   Coupon code, type (fixed/percentage), validity period, usage limit,
    minimum cart value, maximum discount, active state.
-   Delivery fee and platform fee configuration.
-   Tax configuration appropriate for the demo.
-   Do not hard-code fees in the frontend.

## Support and audit

-   Support ticket list, filters, assignment, notes, status and
    resolution.
-   Audit important actions: actor, action, entity, entity ID,
    timestamp, and safe before/after summary.
-   Audit logs must be append-only from normal application flows.

## Analytics

-   Orders and revenue over time.
-   Best-selling products.
-   Category performance.
-   Store fulfilment time.
-   Average delivery time.
-   Cancellation reasons.
-   Stockout rate.
-   Delivery partner task counts.
-   Clearly label demo/seeded data and explain metric definitions.

## Admin acceptance criteria

-   Admin can manage stores, products, users, orders and configuration
    according to permissions.
-   Admin actions are validated by the backend and audited.
-   Dashboard values are computed from database records, not hard-coded
    constants.
-   Filters, pagination, date ranges, and charts work.
-   Unauthorized roles cannot access protected APIs by changing URLs or
    making direct requests.

------------------------------------------------------------------------

# 4D. Store Manager web dashboard

This is a separate web application with a simplified, operational
interface designed for store staff. It must not expose global admin
capabilities.

## Roles

-   `STORE_MANAGER`: manage assigned store and its operations.
-   `STORE_STAFF` (optional): perform picking/packing tasks with
    restricted permissions.

A store manager must only access stores assigned to them. Enforce this
on the backend.

## Main navigation

-   Store Overview
-   Incoming Orders
-   Active Fulfilment
-   Inventory
-   Stock Adjustments
-   Low Stock / Expiry
-   Store Reports
-   Staff (optional)
-   Settings

## Store overview

-   New orders.
-   Orders being picked.
-   Orders awaiting handover.
-   Low-stock products.
-   Out-of-stock products.
-   Store open/closed status.
-   Average picking and packing time.

## Order fulfilment workflow

Implement the following explicit workflow:

1.  `PLACED`: order is created and awaiting store acceptance.
2.  `ACCEPTED`: store accepts the order.
3.  `PICKING`: staff begins collecting items.
4.  `PACKED`: all items are verified and packed.
5.  `READY_FOR_PICKUP`: order is ready for delivery partner.
6.  `PICKED_UP`: delivery partner confirms collection.
7.  `OUT_FOR_DELIVERY`: partner is travelling to customer.
8.  `DELIVERED`: customer OTP is verified.
9.  Terminal/exception states: `CANCELLED`, `REJECTED`,
    `DELIVERY_FAILED`, `RETURNED`, as appropriate.

Use a backend state machine to validate transitions. Do not allow
arbitrary status edits from the UI.

### Picking interface

-   Show item name, image, SKU/barcode, quantity, and picking status.
-   Mark each item as picked.
-   Scan barcode where device/browser camera support exists; provide
    manual SKU verification fallback.
-   If an item is unavailable, allow a substitution proposal or mark
    unavailable.
-   Any customer-visible substitution must be approved by the customer
    or follow a clearly documented consent policy.
-   Show progress, e.g. 4 of 6 items picked.

### Packing and handover

-   Verify all order lines.
-   Mark order packed.
-   Generate a pickup code/QR token.
-   Show assigned delivery partner when available.
-   Confirm handover only after partner verifies pickup.
-   Record timestamps for acceptance, picking start, packed, and
    handover.

### Inventory management

-   View inventory for assigned store only.
-   Search/filter by product, SKU, category, stock level.
-   Receive stock and adjust stock with a mandatory reason.
-   Mark damaged/expired/wasted units.
-   Configure reorder threshold.
-   Show low-stock and out-of-stock alerts.
-   Track batch/expiry date where available.
-   Record inventory movement history.

### Store reports

-   Orders processed by date.
-   Average acceptance/picking/packing time.
-   Stock adjustments and wastage.
-   Stockout incidents.
-   Best-selling products.

## Store Manager acceptance criteria

-   Manager can only access assigned store data.
-   Manager can accept and fulfil eligible orders.
-   Inventory changes are recorded with actor, reason and timestamp.
-   The system prevents packing an order with unresolved unavailable
    items.
-   A packed order cannot be handed over without valid pickup
    verification.
-   Store manager cannot edit global users, other stores, or global
    platform settings.

------------------------------------------------------------------------

# 5. Shared backend modules

Implement the backend as clearly separated packages/modules.

## 5.1 Authentication and authorization

-   Registration/login.
-   Password hashing using a modern adaptive hash (e.g. BCrypt/Argon2).
-   JWT access token and refresh token rotation/revocation strategy.
-   Role and permission checks.
-   Account status checks.
-   Store-scoped authorization for store managers.
-   Customer ownership checks for customer resources.
-   Delivery partner assignment checks for delivery resources.
-   Rate limiting for sensitive authentication endpoints where
    practical.
-   Never return password hashes or tokens in logs.

## 5.2 User and profile management

-   Customer, admin, store manager, store staff and delivery partner
    profiles.
-   Addresses.
-   Account status.
-   Role assignment restricted to authorized admins.
-   Profile update and account deactivation rules.

## 5.3 Store and serviceability

-   Store coordinates and operating hours.
-   Service radius or delivery polygon.
-   Store active/closed state.
-   Customer address serviceability.
-   Eligible store selection based on:
    1.  Store is active and open.
    2.  Customer address is inside service area.
    3.  Store can fulfil all requested items.
    4.  Prefer shortest distance / configured selection score.
-   Return a clear reason if no store is eligible.

## 5.4 Product catalogue

-   Products and categories.
-   SKU/barcode uniqueness.
-   Product image metadata.
-   Search and pagination.
-   Product active state.
-   Tax and unit/pack information.

## 5.5 Inventory

-   Store-specific stock.
-   Available, reserved, damaged, expired/wasted quantities.
-   Inventory movement ledger.
-   Reorder threshold.
-   Batch/expiry information as an extension.
-   Atomic reservation and release.
-   Stock adjustment with reason and actor.
-   Do not rely only on a cached stock number; preserve an auditable
    source of truth.

Suggested stock invariant:

`on_hand_quantity >= reserved_quantity >= 0`

`available_quantity = on_hand_quantity - reserved_quantity`

A successful order reservation must not make available quantity
negative.

## 5.6 Cart and pricing

-   Cart belongs to one customer and selected store.
-   Server recalculates price and availability.
-   Validate coupon rules server-side.
-   Return a full price breakdown.
-   Recalculate when stock, price, coupon, address, or store changes.
-   Never accept a client-submitted total as authoritative.

## 5.7 Order management

-   Create order transactionally.
-   Snapshot product name, SKU, unit price, tax and quantity into order
    lines so historic orders remain accurate if catalogue data changes.
-   Reserve inventory.
-   Maintain order status history.
-   Cancellation and refund rules.
-   Idempotent order placement.
-   Order event timeline.
-   Store and customer ownership validation.

## 5.8 Payment

-   Payment intent/record.
-   Simulated success/failure flow.
-   COD where configured.
-   Payment state independent of order state.
-   Refund record and status.
-   Idempotent payment callback simulation.
-   Never store raw payment credentials.

## 5.9 Dispatch and delivery

-   Partner online/offline state.
-   Last known location and timestamp.
-   Eligible partner selection.
-   Assignment expiry and rejection handling.
-   Atomic assignment.
-   Pickup token.
-   Delivery OTP.
-   Delivery attempt and failure reason.
-   Delivery event history.
-   Partner earnings ledger (demo).

## 5.10 Notifications and real-time events

-   In-app notifications.
-   Push notifications when configured.
-   WebSocket/SSE events for order status and active delivery location.
-   Fallback polling if real-time transport is unavailable.
-   Events should be scoped so users only receive updates for resources
    they are authorized to see.

## 5.11 Analytics and audit

-   Aggregate order, revenue, fulfilment, inventory and delivery
    metrics.
-   Define metric calculations.
-   Audit sensitive admin/store actions.
-   Use pagination and date filters.
-   Avoid exposing personal data in analytics views unnecessarily.

------------------------------------------------------------------------

# 6. Core database design

Create a normalized PostgreSQL schema with migrations. The following is
a conceptual minimum; refine it during implementation and document the
final ER diagram.

## Main entities

  -----------------------------------------------------------------------
  Entity                              Important fields / purpose
  ----------------------------------- -----------------------------------
  `users`                             id, name, email/phone,
                                      password_hash, status, created_at

  `roles`                             id, name

  `user_roles`                        user_id, role_id

  `customer_profiles`                 user_id, profile fields

  `delivery_partner_profiles`         user_id, vehicle_type,
                                      availability, verification status

  `store_manager_assignments`         user_id, store_id, active

  `addresses`                         id, customer_id, label, address
                                      fields, lat, lng

  `stores`                            id, name, address, lat, lng,
                                      service area, opening hours, status

  `categories`                        id, name, parent_id, active

  `products`                          id, SKU, barcode, name,
                                      description, category_id,
                                      image_url, unit, tax rate, active

  `store_inventory`                   id, store_id, product_id, on_hand,
                                      reserved, reorder_level, version

  `inventory_movements`               id, store_id, product_id,
                                      movement_type, quantity, reason,
                                      actor_id, created_at

  `inventory_batches`                 id, store_id, product_id,
                                      batch_code, expiry_date, quantity
                                      (optional MVP extension)

  `carts`                             id, customer_id, store_id,
                                      updated_at

  `cart_items`                        id, cart_id, product_id, quantity

  `coupons`                           id, code, discount_type, value,
                                      min_cart, max_discount, validity,
                                      usage limits

  `orders`                            id, order_number, customer_id,
                                      store_id, address
                                      snapshot/reference, status, totals,
                                      timestamps

  `order_items`                       id, order_id, product snapshot,
                                      quantity, unit price, tax, discount

  `order_status_history`              id, order_id, from_status,
                                      to_status, actor_id, note,
                                      timestamp

  `payments`                          id, order_id, method, status,
                                      amount, provider_reference

  `refunds`                           id, payment_id, amount, reason,
                                      status

  `delivery_assignments`              id, order_id, partner_id, status,
                                      assigned_at, accepted_at,
                                      completed_at

  `delivery_locations`                id, assignment_id, lat, lng,
                                      recorded_at

  `delivery_otps`                     id, order_id, hashed_otp,
                                      expires_at, verified_at

  `support_tickets`                   id, customer_id, order_id,
                                      category, description, status,
                                      assigned_to

  `reviews`                           id, customer_id, order_id,
                                      product_id, rating, comment

  `notifications`                     id, user_id, type, payload,
                                      read_at, created_at

  `audit_logs`                        id, actor_id, action, entity_type,
                                      entity_id, safe_metadata,
                                      created_at
  -----------------------------------------------------------------------

### Database constraints and indexes

-   Unique constraints for user email/phone where present, SKU, barcode
    where present, coupon code, order number.
-   Foreign keys for all relationships.
-   Check constraints for nonnegative quantities and valid ratings.
-   Index common lookups: order number, customer + created date, store +
    status, inventory store + product, partner + assignment status,
    notification user + read status.
-   Use database transactions for critical workflows.
-   Store order line snapshots to preserve historical correctness.
-   Avoid deleting records that are needed for order, payment,
    inventory, or audit history; use soft deactivation where
    appropriate.

------------------------------------------------------------------------

# 7. Order and payment state machines

## 7.1 Order state machine

Implement allowed transitions in a dedicated backend domain service. The
following is a suggested workflow; document any necessary exception
transitions.

``` text
PLACED
  ├── ACCEPTED
  │     └── PICKING
  │            └── PACKED
  │                   └── READY_FOR_PICKUP
  │                          └── PICKED_UP
  │                                 └── OUT_FOR_DELIVERY
  │                                        └── DELIVERED
  ├── REJECTED
  └── CANCELLED

Additional exception states:
DELIVERY_FAILED
RETURNED
```

Rules: - Only customer/admin can request cancellation, subject to policy
and state. - Store manager can accept/reject and progress fulfilment
states for assigned store orders. - Delivery partner can progress pickup
and delivery states only for their own assignment. - Only backend
delivery OTP verification can finalize `DELIVERED`. - A terminal state
cannot be casually reopened. - Every transition records actor,
timestamp, old state, new state and reason. - Inventory reservation is
released on valid cancellation/rejection. - Inventory is deducted from
on-hand stock at a clearly defined point, preferably on successful
fulfilment/handover, with the reservation maintained until then.
Document the chosen accounting model and ensure no double deduction.

## 7.2 Payment state machine

``` text
PENDING → SUCCESS
PENDING → FAILED
SUCCESS → REFUNDED
SUCCESS → PARTIALLY_REFUNDED
```

-   COD may have a separate collection status.
-   Payment failure must not silently mark an order paid.
-   Refunds require an auditable record.
-   For a simulated gateway, provide deterministic demo success/failure
    paths.

------------------------------------------------------------------------

# 8. API design requirements

All endpoints use `/api/v1`. Use JSON, consistent validation, pagination
and error responses. Publish the actual API contract through OpenAPI.

Suggested endpoint groups (the exact endpoint names may be refined, but
functionality must exist):

## Authentication

-   `POST /auth/register`
-   `POST /auth/login`
-   `POST /auth/refresh`
-   `POST /auth/logout`
-   `GET /auth/me`

## Customer

-   `GET /customer/profile`
-   `PATCH /customer/profile`
-   `GET /customer/addresses`
-   `POST /customer/addresses`
-   `PATCH /customer/addresses/{id}`
-   `DELETE /customer/addresses/{id}`

## Catalogue and serviceability

-   `GET /catalogue/categories`
-   `GET /catalogue/products`
-   `GET /catalogue/products/{id}`
-   `GET /serviceability?lat={lat}&lng={lng}`

## Cart and checkout

-   `GET /cart`
-   `POST /cart/items`
-   `PATCH /cart/items/{id}`
-   `DELETE /cart/items/{id}`
-   `POST /checkout/quote`
-   `POST /orders`

## Orders

-   `GET /orders`
-   `GET /orders/{id}`
-   `GET /orders/{id}/timeline`
-   `POST /orders/{id}/cancel`
-   `POST /orders/{id}/delivery-otp/verify`

## Store manager

-   `GET /store-manager/overview`
-   `GET /store-manager/orders`
-   `POST /store-manager/orders/{id}/accept`
-   `POST /store-manager/orders/{id}/reject`
-   `POST /store-manager/orders/{id}/start-picking`
-   `POST /store-manager/orders/{id}/items/{itemId}/pick`
-   `POST /store-manager/orders/{id}/items/{itemId}/unavailable`
-   `POST /store-manager/orders/{id}/pack`
-   `GET /store-manager/inventory`
-   `POST /store-manager/inventory/adjustments`
-   `GET /store-manager/reports`

## Delivery partner

-   `PATCH /delivery/availability`
-   `POST /delivery/location`
-   `GET /delivery/assignments`
-   `POST /delivery/assignments/{id}/accept`
-   `POST /delivery/assignments/{id}/reject`
-   `POST /delivery/assignments/{id}/arrived-at-store`
-   `POST /delivery/assignments/{id}/pickup`
-   `POST /delivery/assignments/{id}/out-for-delivery`
-   `POST /delivery/assignments/{id}/delivery-attempt`
-   `GET /delivery/earnings`
-   `GET /delivery/history`

## Admin

-   CRUD endpoints for users, stores, products, categories, coupons and
    service zones.
-   Order search and permitted operations.
-   Delivery partner management and reassignment.
-   Analytics endpoints.
-   Support ticket management.
-   Audit log search.

### API error format

Use a consistent response shape, for example:

``` json
{
  "timestamp": "2026-01-01T10:00:00Z",
  "status": 409,
  "code": "INSUFFICIENT_STOCK",
  "message": "One or more items are no longer available in the selected quantity.",
  "details": []
}
```

Do not expose stack traces or internal implementation details to
clients.

------------------------------------------------------------------------

# 9. Algorithmic features / academic engineering contribution

The project should include at least **two technically meaningful
algorithms** beyond ordinary CRUD operations. Implement and evaluate
them, and document their design, performance, and limitations.

## 9.1 Algorithmic store selection (required)

Given customer coordinates and a cart: 1. Find stores whose service area
contains the address and that are open. 2. Filter stores that have
enough available stock for every cart item. 3. Rank eligible stores
using a documented score based on distance, fulfilment load and
estimated preparation time. 4. Select the highest-ranked feasible store.
5. Return the selected store and a human-readable reason/estimate.

Baseline: nearest open store with stock.

Improved method: weighted score, for example:

`score = w1 * normalized_distance + w2 * normalized_queue_load + w3 * normalized_picking_time`

Lower score is better. Normalize inputs and document weights. Evaluate
selection latency and fulfilment estimate against the nearest-store
baseline.

## 9.2 Delivery partner allocation (required)

Candidate partner eligibility: - Active account. - Online. - Recent
location update. - No conflicting active assignment, unless batching is
explicitly supported. - Within configurable pickup radius.

Possible scoring factors: - Distance to store. - Current active
workload. - Estimated travel time. - Partner availability duration.

Baseline: nearest available partner.

Improved method: weighted score or a simple optimization approach.
Explain the trade-offs and prevent assignment races with database
transactions/locking.

Evaluate: - Assignment latency. - Average partner-to-store distance. -
Assignment success rate. - Reassignment/rejection rate using test
scenarios.

## 9.3 Demand forecasting (optional advanced feature)

Use historical/seeded order-line data to forecast product demand by
store and time period.

-   Start with a simple baseline (moving average or seasonal naive).
-   If sufficient data is available, evaluate an additional
    explainable forecasting method against the baseline.
-   Report MAE and RMSE on a held-out time split.
-   Do not claim accurate real-world forecasting from tiny synthetic
    data.
-   Show forecast, actual values, and confidence/limitations in Admin.

## 9.4 Operational analytics

Compute: - Average order value. - Order fulfilment time. - Average
picking time. - Average delivery time. - Cancellation rate. - Stockout
rate. - Top products. - Store and delivery partner performance.

Document every formula and exclude cancelled/refunded cases where
appropriate.

------------------------------------------------------------------------

# 10. UI/UX and design system

The product should look like a polished modern quick-commerce service,
not a generic admin template.

## Visual direction

-   Brand: original and configurable; use a temporary name such as
    QuickKart.
-   Customer app: warm, energetic, clean shopping experience; strong
    product imagery and clear prices.
-   Delivery app: high-contrast operational interface with large action
    buttons and minimal distractions.
-   Admin web: data-dense but readable, clear tables, filters, charts
    and status indicators.
-   Store manager web: task-focused, fast order processing, large
    picking controls and clear queue states.
-   Responsive websites: desktop-first but usable on tablets and smaller
    screens.
-   Consistent typography, spacing, colors, icons, border radii and
    component behavior.

## UX requirements

-   Include loading skeletons/spinners where appropriate.
-   Include empty states, errors, retry actions and offline states.
-   Confirm destructive actions.
-   Use clear status labels and consistent status colors.
-   Provide keyboard navigation and accessible labels on web.
-   Avoid tiny tap targets on Android.
-   Do not use fake charts or arbitrary metrics.
-   Do not show a map that is blank when the API key is absent; show a
    useful fallback with address and coordinates.
-   Avoid excessive animations that slow operational workflows.

------------------------------------------------------------------------

# 11. Security, privacy and reliability

Minimum requirements:

-   Passwords hashed using BCrypt or Argon2.
-   JWT validation and secure refresh flow.
-   Role-based and resource-level authorization.
-   CORS restricted to configured frontend origins.
-   Input validation and output encoding.
-   Parameterized database access through ORM/repositories.
-   Rate limiting for login/OTP and sensitive endpoints where practical.
-   No secrets committed to Git.
-   No sensitive tokens in logs.
-   HTTPS in deployed environments.
-   Customer address and live location visible only to authorized actors
    with a legitimate order relationship.
-   Delivery partner location collection only while online/actively
    working, with clear permission and disclosure.
-   Audit logs for privileged changes.
-   Database backup instructions for demo deployment.
-   Graceful handling of backend/network unavailability.
-   No payment card or banking credential storage.

------------------------------------------------------------------------

# 12. Testing strategy

Testing is a core project deliverable, not an afterthought.

## Backend unit tests

-   Price calculation and coupon limits.
-   Store serviceability and selection.
-   Inventory reservation/release.
-   Concurrent stock reservation.
-   Order state transition validation.
-   Dispatch eligibility and assignment scoring.
-   Delivery OTP expiry and verification.
-   Role and store-scope authorization.

## Backend integration tests

-   Register/login.
-   Product and inventory retrieval.
-   Place order.
-   Store accepts and fulfils.
-   Partner accepts assignment and picks up.
-   Customer delivery OTP completes order.
-   Cancellation and inventory release.
-   Payment failure/success/refund simulation.

## Android tests

-   Login/session.
-   Cart quantity and checkout flow.
-   Order tracking state display.
-   Partner availability and assignment actions.
-   Permission-denied and location-disabled states.

## Web tests

-   Admin login and role restrictions.
-   Store manager cannot access another store.
-   Product/store management.
-   Order picking and packing.
-   Inventory adjustment.
-   Filters, pagination and forms.

## End-to-end demonstration scenario

The final demonstration must support this complete scenario:

1.  Admin creates two stores and a catalogue of at least 30 products.
2.  Admin adds store-specific stock and creates demo users.
3.  Customer logs in and selects an address.
4.  Customer browses products, adds at least three products to cart and
    checks out.
5.  Backend selects an eligible store and reserves inventory.
6.  Store Manager logs in and sees the new order.
7.  Store Manager accepts it, starts picking, verifies items and marks
    it packed.
8.  Backend assigns an online delivery partner.
9.  Delivery Partner receives and accepts the assignment.
10. Partner verifies pickup and starts delivery.
11. Customer sees order status and partner location/demo location.
12. Partner enters delivery completion flow; customer OTP is verified
    server-side.
13. Order becomes delivered.
14. Admin dashboard reflects the order and updated metrics.
15. Inventory, payment, order history and audit records remain
    consistent.

Also demonstrate at least one failure case: - Two customers attempt to
buy the final unit; only one reservation succeeds. - Or a payment fails
and the order/payment state is handled correctly. - Or a partner
rejects/times out and dispatch retries safely.

------------------------------------------------------------------------

# 13. Seed data and demo accounts

Provide a repeatable seed process for local development.

Suggested seed data: - 2--3 stores in one demo city. - 8--12
categories. - 30--50 products. - Store-specific stock, including some
low-stock and unavailable items. - At least 5 customers. - At least 3
delivery partners. - At least 2 store managers assigned to different
stores. - Admin roles. - A set of completed, active, cancelled and
failed demo orders for analytics.

Create demo accounts with passwords documented only in local development
instructions. Clearly label them as development-only. Never use these
credentials in production.

------------------------------------------------------------------------

# 14. Repository structure

Use a monorepo unless the current repository strongly suggests
otherwise.

Suggested structure:

``` text
quick-commerce-platform/
├── README.md
├── .gitignore
├── .env.example
├── docker-compose.yml
├── docs/
│   ├── IMPLEMENTATION_PLAN.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_CONTRACT.md
│   ├── TEST_PLAN.md
│   ├── DECISIONS.md
│   ├── diagrams/
│   └── report/
├── backend/
│   ├── build.gradle
│   └── src/
├── customer-android/
│   ├── app/
│   └── README.md
├── delivery-android/
│   ├── app/
│   └── README.md
├── admin-web/
│   ├── src/
│   └── README.md
├── store-manager-web/
│   ├── src/
│   └── README.md
├── shared/
│   └── api-contracts/   # optional generated/shared schemas
└── scripts/
    ├── dev-start.sh
    ├── dev-reset.sh
    └── seed-data.sh
```

Do not force this exact layout if the existing repository already has a
sensible structure. Keep the four clients and backend clearly separated.

------------------------------------------------------------------------

# 15. Implementation phases and priority

Build in the following order. A working end-to-end MVP is more valuable
than many incomplete advanced modules.

## Phase 0 --- Repository and design foundation

-   Inspect repository.
-   Confirm toolchains and environment.
-   Create architecture and implementation documents.
-   Establish formatting, linting, and test commands.
-   Create shared design tokens and API conventions.

**Exit condition:** all projects build or have documented environment
blockers; architecture and data model are reviewed.

## Phase 1 --- Backend foundation

-   PostgreSQL schema and migrations.
-   Authentication and roles.
-   Seed users, stores, products and inventory.
-   Product and store APIs.
-   Swagger documentation.

**Exit condition:** all four clients can authenticate and fetch
role-appropriate data.

## Phase 2 --- Customer shopping vertical slice

-   Customer Android login.
-   Address and serviceability.
-   Catalogue/search.
-   Cart and checkout quote.
-   Order creation with stock reservation.

**Exit condition:** customer can place a valid order end-to-end through
backend APIs.

## Phase 3 --- Store fulfilment vertical slice

-   Store Manager login and store-scoped dashboard.
-   Incoming order queue.
-   Accept/reject.
-   Picking, unavailable item and packing.
-   Pickup-ready state.

**Exit condition:** store manager can process an order without direct
database edits.

## Phase 4 --- Delivery vertical slice

-   Partner login and availability.
-   Dispatch assignment.
-   Accept/reject.
-   Pickup verification.
-   Location updates.
-   Delivery OTP completion.

**Exit condition:** order reaches delivered through the delivery app and
backend validation.

## Phase 5 --- Admin operations

-   User/store/product/category management.
-   Inventory overview.
-   Order operations.
-   Coupons/configuration.
-   Support and audit logs.
-   Analytics.

**Exit condition:** admin can configure and monitor the demo platform.

## Phase 6 --- Real-time and advanced algorithms

-   WebSocket/SSE updates.
-   Live delivery location.
-   Store selection scoring.
-   Delivery partner allocation scoring.
-   Demand forecasting if time and data permit.

**Exit condition:** algorithms have documented baselines and measurable
evaluation results.

## Phase 7 --- Hardening and submission

-   Automated tests.
-   Concurrency tests.
-   Security review.
-   UI consistency.
-   Native PostgreSQL & environment verification (Docker setup deferred/optional).
-   Demo data reset.
-   Architecture/ER/use-case/sequence diagrams.
-   Final report and presentation.

**Exit condition:** the complete demo scenario and at least one failure
scenario pass reliably.

------------------------------------------------------------------------

# 16. Academic report and presentation requirements

Generate documentation suitable for an 8-credit B.Tech project.

The report should contain:

1.  Abstract.
2.  Problem statement.
3.  Motivation and objectives.
4.  Existing system and limitations.
5.  Proposed system.
6.  Scope and assumptions.
7.  Functional and non-functional requirements.
8.  System architecture.
9.  Technology selection and justification.
10. Use-case diagram.
11. DFD / context diagram where required by department.
12. ER diagram.
13. Sequence diagrams for order placement, store fulfilment and
    delivery.
14. Database design.
15. API design.
16. Algorithm design and pseudocode.
17. Implementation screenshots.
18. Testing strategy, test cases and actual results.
19. Performance evaluation with measured values.
20. Security and privacy considerations.
21. Limitations.
22. Future scope.
23. Conclusion.
24. References.

Do not fabricate performance results, user studies, citations, or test
outcomes. Mark unmeasured items as pending. Distinguish synthetic test
data from real operational data.

Suggested project title:

**"Design and Development of an Intelligent Multi-Store Quick-Commerce
Platform with Real-Time Order Orchestration and Automated Delivery
Allocation."**

------------------------------------------------------------------------

# 17. Definition of Done

The project is not complete merely because screens exist.

A feature is done only when: - UI is implemented. - Backend
endpoint/business logic exists where required. - Database persistence
works. - Authorization is enforced. - Loading, error and empty states
exist. - Relevant tests pass. - API documentation is updated. - No
critical console/build/runtime errors remain. - The feature has been
manually verified in the end-to-end flow.

## Minimum final acceptance checklist

-   [ ] Customer Android app builds and runs.
-   [ ] Delivery Partner Android app builds and runs.
-   [ ] Admin website builds and runs.
-   [ ] Store Manager website builds and runs.
-   [ ] Shared backend builds and runs.
-   [ ] Database migrations run from a clean database.
-   [ ] Seed data can be loaded repeatably.
-   [ ] Authentication and role restrictions work.
-   [ ] Store-level access restrictions work.
-   [ ] Customer can place an order.
-   [ ] Inventory reservation prevents overselling.
-   [ ] Store can accept, pick and pack.
-   [ ] Delivery partner can accept, pick up and deliver.
-   [ ] Delivery OTP is verified server-side.
-   [ ] Order/payment/inventory states remain consistent.
-   [ ] Admin analytics use actual database data.
-   [ ] Critical automated tests pass.
-   [ ] Full demo scenario passes.
-   [ ] Failure scenario passes.
-   [ ] Setup and demo instructions are documented.
-   [ ] Architecture, ER and sequence diagrams are included.
-   [ ] No secrets or production credentials are committed.

------------------------------------------------------------------------

# 18. Final implementation instructions

**Start by inspecting the repository, then create the implementation
plan and architecture documents. Implement the platform in structured,
verifiable stages.**

Work milestone by milestone. Prioritize a complete vertical slice across
all four clients and the backend. Keep the code readable, typed,
modular, documented, and testable.

If time becomes constrained, preserve this priority order:

1.  Authentication and authorization.
2.  Customer catalogue, cart and order placement.
3.  Store Manager order acceptance, picking and packing.
4.  Delivery Partner assignment, pickup and delivery.
5.  Admin management and operational visibility.
6.  Inventory concurrency and audit correctness.
7.  Real-time updates.
8.  Intelligent store selection and delivery allocation.
9.  Demand forecasting and other optional enhancements.

**Do not sacrifice a working, tested order lifecycle to build
superficial advanced features.**

The final system must demonstrate that four distinct clients operate on
one consistent quick-commerce backend, with reliable order
orchestration, store-level inventory, role-based access, and measurable
engineering contributions.
