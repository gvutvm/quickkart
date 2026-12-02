# QuickKart — Development Roadmap & Implementation Milestones (Refined)

## 1. Project Feasibility & Scope Boundary (8-Credit Major Project)

To guarantee successful delivery of a polished, production-quality academic project, features are categorized into three explicit tiers:

### 1.1 Essential Tier (Must-Have for Grading & Demonstration)
- Shared Spring Boot 4.1.3 backend + native PostgreSQL 19.0 database.
- 4 working client applications: Customer Android, Delivery Android, Store Manager Web, Admin Web.
- Complete 10-state order lifecycle with atomic stock reservation and zero overselling guarantee.
- Store-scoped order picking and handover verification with 4-character pickup token.
- Secure doorstep delivery verification with keyed HMAC-SHA-256 6-digit OTP.
- Two algorithmic contributions (Store Selection & Delivery Partner Allocation) with benchmark comparisons using identical datasets and conditions.
- High-concurrency automated tests and repeatable seed data reset scripts.

### 1.2 Optional Tier (Targeted as Optimization / Post-MVP)
- STOMP over WebSocket push events (Milestone 6) alongside resilient REST polling fallbacks.
- CSV bulk product catalogue import in Admin Dashboard.
- Advanced multi-filter category faceted search.

### 1.3 Postponed / Out of Scope (Explicitly Excluded to Protect Timelines)
- Multi-store basket splitting (fulfilling one order from multiple dark stores simultaneously).
- Real payment gateway production onboarding (requires merchant credentials; simulated gateway used).
- Real SMS gateway integration (requires paid DLT registration; demo OTP flow used).
- Complex machine learning demand forecasting (synthetic synthetic models with unmeasured data).

---

## 2. Milestone Breakdown & Delivery Sequence

```mermaid
flowchart TD
    M0["Milestone 0: Toolchain, Native DB & Project Scaffolding"] --> M1["Milestone 1: Backend Foundation, DB Schema & Auth"]
    M1 --> M2["Milestone 2: Customer App & Shopping Slice (REST Polling)"]
    M1 --> M3["Milestone 3: Store Fulfilment Slice (REST Polling)"]
    M1 --> M4["Milestone 4: Delivery Partner App & Dispatch Slice (REST Polling)"]
    M2 & M3 & M4 --> M5["Milestone 5: Admin Operations, Analytics & Audit"]
    M5 --> M6["Milestone 6: Intelligent Algorithms & Real-Time Optimization (STOMP)"]
    M6 --> M7["Milestone 7: Concurrency Hardening, E2E Verification & Report Package"]
```

---

## 3. Milestone Specifications

### Milestone 0: Toolchain, Scaffolding & Infrastructure
- **Scope:**
  - Verify Java 21 (Eclipse Temurin JDK 21 at `D:\Program Files D\Eclpise`), Node.js 24, and Android Studio 2026.2.2 with Android SDK (API 35 target, compileSdk 35 at `D:\Users\GAUTAM\AppData\Local\Android\Sdk`).
  - Setup `.env.example` with placeholder credentials for native PostgreSQL 19 on Windows localhost:5432.
  - Mark `docker-compose.yml` as deferred/optional for future reference.
  - Bootstrap project skeletons: `backend/` (project-specific Gradle Wrapper 8.14, Spring Boot 4.1.3, pgJDBC 42.7.14, Flyway 13.13.0, Springdoc OpenAPI 3.2.0), `admin-web/` (Vite 5.4.14 + React 18.3.1 + TypeScript 5.5.4 + Tailwind 3.4.15), `store-manager-web/` (Vite 5.4.14 + React 18.3.1 + TypeScript 5.5.4 + Tailwind 3.4.15), `customer-android/` (AGP 8.7.2, Gradle Wrapper 8.10.2, Kotlin 2.0.21, Compose BOM 2024.10.01), `delivery-android/` (AGP 8.7.2, Gradle Wrapper 8.10.2, Kotlin 2.0.21, Compose BOM 2024.10.01).
- **Acceptance Criteria:** Native PostgreSQL 19.0 service is running on Windows; all 5 sub-projects compile clean.

### Milestone 1: Spring Boot Backend Foundation, PostgreSQL Schema & Auth
- **Scope:**
  - Flyway migrations `V1__init_schema.sql` through `V5__seed_data.sql` (23 tables).
  - Spring Data JPA entities, repositories, and custom locking queries.
  - Spring Security with stateless JWT filter, BCrypt password hashing, and refresh token rotation.
  - 4 core roles seeded (`ROLE_CUSTOMER`, `ROLE_DELIVERY_PARTNER`, `ROLE_STORE_MANAGER`, `ROLE_ADMIN`).
  - OpenAPI Swagger UI configured at `/swagger-ui.html`.
- **Acceptance Criteria:** Migrations pass; auth endpoints return valid JWTs; role barriers verified via MockMvc.

### Milestone 2: Customer Android App & Shopping Vertical Slice
- **Scope:**
  - Customer app onboarding, login with demo OTP.
  - Address selection and store serviceability verification via REST API.
  - Catalogue browsing, search, and live store stock display.
  - Cart management and server-calculated checkout quote (`POST /checkout/quote`).
  - Atomic order placement (`POST /orders`) with inventory reservation and simulated payment.
  - Active order tracking screen with 5-second REST polling.
- **Acceptance Criteria:** Customer can place an order end-to-end; stock is reserved atomically.

### Milestone 3: Store Manager Web Dashboard & Fulfilment Vertical Slice
- **Scope:**
  - Store Manager login with strict store-scoping enforcement.
  - Operational dashboard with incoming order queue (5-second REST polling).
  - Order acceptance and rejection flows with automatic stock release.
  - Interactive item-by-item picking screen with barcode/SKU confirmation.
  - Order packing and pickup token generation (`PACKED` -> `READY_FOR_PICKUP`).
  - Store inventory browser and stock adjustment form with audit reasons.
- **Acceptance Criteria:** Store staff can process orders without direct database edits; store boundaries enforced.

### Milestone 4: Delivery Partner Android App & Dispatch Vertical Slice
- **Scope:**
  - Delivery partner authentication and online/offline shift toggle.
  - Foreground location engine capturing GPS fixes strictly while online.
  - Assignment reception modal with 30-second accept/reject countdown (polled via REST).
  - Navigation guidance to store and customer address.
  - Store arrival and pickup verification via store pickup token (`READY_FOR_PICKUP` -> `PICKED_UP`).
  - Doorstep delivery verification using customer 6-digit OTP verified server-side (`DELIVERED`).
  - Daily/weekly earnings summary and history.
- **Acceptance Criteria:** Partner can accept assignment, pick up with token, and complete delivery with customer OTP.

### Milestone 5: Admin Web Dashboard, Platform Management & Audit
- **Scope:**
  - Admin overview with platform KPIs (Gross sales, active orders, fleet status).
  - Store management: create/edit stores, set coordinates, opening hours, and service radii.
  - Catalogue management: create/edit categories, products, SKUs, and prices.
  - Order operations: global search, timeline inspection, administrative cancellation, and simulated refunds.
  - User and partner fleet management: account verification and suspension.
  - Promotion management: coupon codes and fee configurations.
  - Immutable audit log browser.
- **Acceptance Criteria:** Admin can manage stores, products, users, and audit platform activities.

### Milestone 6: Algorithmic Contributions & Real-Time Optimization
- **Scope:**
  - **Algorithm 1:** Intelligent Store Selection Engine (evaluating distance, stock availability, queue load, picking time).
  - **Algorithm 2:** Delivery Partner Allocation Engine (evaluating distance to store, workload, efficiency, idle fairness).
  - Comparative benchmark tests evaluating baselines vs proposed algorithms.
  - STOMP over WebSocket layer added for push events, with transparent REST polling fallback.
- **Acceptance Criteria:** Algorithmic benchmarks demonstrate measurable improvements over nearest-store baselines.

### Milestone 7: Concurrency Hardening, E2E Verification & Report Package
- **Scope:**
  - High-concurrency race condition testing on stock reservation (`InventoryConcurrencyTest`).
  - Verification of complete 15-step End-to-End demonstration scenario across all 4 clients.
  - Verification of failure scenarios (overselling race, assignment timeout, OTP lockout).
  - Creation of seed data reload scripts (`scripts/dev-reset.sh`, `scripts/seed-data.sh`).
  - Compilation of B.Tech project report package (Architecture, ER diagram, sequence diagrams, benchmark results).
- **Acceptance Criteria:** Full automated test suite passes clean; zero overselling under stress test.
