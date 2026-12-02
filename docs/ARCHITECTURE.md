# QuickKart — System Architecture Specification (Refined)

## 1. Executive Summary & Architectural Vision

QuickKart is an academic, production-grade quick-commerce platform delivering groceries and daily essentials from hyper-local dark stores to customers within micro-fulfilment windows.

The platform is designed around a **clean, modular monolith architecture** hosting a single authoritative backend that powers four distinct client applications:
1. **Customer Android App** (Kotlin + Jetpack Compose)
2. **Delivery Partner Android App** (Kotlin + Jetpack Compose)
3. **Admin Web Dashboard** (React 18 + TypeScript + Vite)
4. **Store Manager Web Dashboard** (React 18 + TypeScript + Vite)

All four clients interact with a unified **Spring Boot 4.1.3 backend** backed by a **PostgreSQL 19.0 relational database** (running natively on Windows localhost:5432). No business logic, pricing computation, stock verification, or state machine transitions are delegated to frontends.

---

## 2. High-Level System Architecture Diagram

```mermaid
flowchart TD
    subgraph Clients ["Client Layer"]
        CA["Customer Android App<br/>(Kotlin + Jetpack Compose)"]
        DA["Delivery Partner Android App<br/>(Kotlin + Jetpack Compose)"]
        AW["Admin Web Dashboard<br/>(React 18 + TS + Vite)"]
        SMW["Store Manager Web Dashboard<br/>(React 18 + TS + Vite)"]
    end

    subgraph Gateway ["Transport & Security Boundary"]
        LB["Reverse Proxy / Nginx / SSL Termination"]
        AUTH["Spring Security JWT Filter<br/>RBAC & Store Scoping"]
    end

    subgraph Backend ["Shared Spring Boot 4.1.3 Modular Monolith (/api/v1)"]
        direction TB
        subgraph CoreModules ["Core Domain Modules"]
            MOD_AUTH["Auth & Identity<br/>(JWT, BCrypt)"]
            MOD_CAT["Catalogue & Stores<br/>(Categories, Products)"]
            MOD_INV["Inventory Engine<br/>(Reservation, Concurrency)"]
            MOD_ORD["Order Orchestrator<br/>(State Machine)"]
            MOD_PAY["Payment Simulator<br/>(Ledger, Refunds)"]
            MOD_DISP["Dispatch & Routing<br/>(Partner Allocation)"]
            MOD_NOTIF["Notification & Polling / Realtime<br/>(REST Polling -> STOMP)"]
            MOD_AUDIT["Audit & Analytics<br/>(Append-Only Log)"]
        end
    end

    subgraph DataLayer ["Data & Storage Layer"]
        PG[("PostgreSQL 19.0 Database<br/>(Flyway Migrations)")]
        STORAGE["Local Storage / Static Assets<br/>(Product Images)"]
    end

    CA -->|HTTPS REST /api/v1| LB
    DA -->|HTTPS REST /api/v1| LB
    AW -->|HTTPS REST /api/v1| LB
    SMW -->|HTTPS REST /api/v1| LB

    LB --> AUTH
    AUTH --> CoreModules
    CoreModules --> PG
    MOD_CAT -.-> STORAGE
```

---

## 3. Communication Strategy: REST Polling First vs WebSockets

To minimize operational complexity, connection loss issues on mobile devices, and proxy/firewall friction during development and academic evaluation:

1. **Milestones 1–5 (MVP Baseline): Robust REST Polling**
   - **Order Tracking (Customer):** Polling `GET /api/v1/orders/{id}` every 5 seconds while tracking screen is visible.
   - **Incoming Queue (Store Manager):** Polling `GET /api/v1/store-manager/orders?status=PLACED` every 5 seconds.
   - **Dispatch Queue (Delivery Partner):** Polling `GET /api/v1/delivery/assignments/active` every 5 seconds while status is `ONLINE`.
   - **Driver Location (Delivery Partner):** Periodic HTTP `POST /api/v1/delivery/location` every 5–10 seconds when status is `OUT_FOR_DELIVERY`.
   - **Benefits:** Deterministic debugging, zero mobile connection teardown bugs, simple HTTP caching with conditional headers (`ETag` / `If-Modified-Since`).

2. **Milestone 6 (Optimization Layer): STOMP over WebSocket**
   - Introduced as an enhancement for instant event broadcasts (`/topic/orders/{id}`, `/topic/stores/{storeId}/orders`).
   - Clients maintain graceful degradation to REST polling if WebSocket disconnects.

---

## 4. Consolidated Role-Based Access Control (RBAC)

To avoid over-engineering and permission fragmentation in an academic project, the platform standardizes on **4 Core Concrete Roles**:

| Role Name | Target Users | Allowed Capabilities |
| :--- | :--- | :--- |
| `ROLE_CUSTOMER` | Shoppers | Manage profile, addresses, cart, quote, checkout, own orders, own reviews. |
| `ROLE_DELIVERY_PARTNER` | Delivery Riders | Toggle online/offline, stream GPS, accept/reject assignments, store pickup, verify delivery OTP, view earnings. |
| `ROLE_STORE_MANAGER` | Dark Store Staff | Access assigned dark store queue, accept/reject orders, pick items, pack orders, hand over orders, adjust store inventory. |
| `ROLE_ADMIN` | Platform Admins & Ops | Full platform access: create stores, manage catalogue & SKUs, configure coupons & fees, cancel orders, initiate refunds, inspect audit logs and analytics. |

---

## 5. Component Architecture & Technology Choices

### 5.1 Customer Android Application
- **Environment & IDE:** Android Studio 2026.2.2 (installed at `D:\Program Files D\Android\Android Studio`)
- **SDK & Targets:** Compile SDK 35 (Android 15), Target SDK 35, Min SDK 26 (Android 8.0)
- **Toolchain:** AGP 8.7.2 + Gradle Wrapper 8.10.2 + Kotlin 2.0.21
- **UI Framework:** Jetpack Compose + Material 3 (Compose BOM 2024.10.01) via Kotlin 2.0+ Compose Compiler plugin
- **Architecture Pattern:** Clean Architecture + MVVM + Repository Pattern
- **Async & State:** Kotlin Coroutines + StateFlow / SharedFlow
- **Networking & Serialization:** OkHttp 4.12 + Retrofit 2.11 + Kotlinx Serialization
- **Local Persistence:** Jetpack DataStore (tokens, session) + Room Database (offline browsing cache)
- **Location:** FusedLocationProviderClient with manual address fallback; OpenStreetMap / Maps Compose fallback.

### 5.2 Delivery Partner Android Application
- **Environment & IDE:** Android Studio 2026.2.2
- **SDK & Targets:** Compile SDK 35, Target SDK 35, Min SDK 26
- **Toolchain:** AGP 8.7.2 + Gradle Wrapper 8.10.2 + Kotlin 2.0.21
- **UI Framework:** Jetpack Compose + Material 3 (High-contrast operational UI, large touch targets)
- **Architecture:** MVVM + Clean Architecture + Repository Pattern
- **Background Location Engine:** Android Foreground Service with ongoing notification collecting GPS fixes via `FusedLocationProviderClient` strictly while status is `ONLINE` or `OUT_FOR_DELIVERY`.
- **Networking:** Retrofit + OkHttp with configurable polling interval.

### 5.3 Admin Web Dashboard
- **Stack:** React 18.3 + TypeScript 5.5 + Vite 5.4 + Tailwind CSS 3.4
- **State Management & Querying:** TanStack Query v5 + Zustand
- **Components & Tables:** Radix UI / Shadcn UI + TanStack Table v8
- **Data Visualization:** Recharts for sales, fulfillment latency, and fleet distribution.

### 5.4 Store Manager Web Dashboard
- **Stack:** React 18.3 + TypeScript 5.5 + Vite 5.4 + Tailwind CSS 3.4
- **Operational Design:** High-speed keyboard and barcode entry support, audio alerts on new orders, store-scoped tenancy.

### 5.5 Shared Backend (Modular Monolith)
- **Language & Runtime:** Java 21 LTS (Eclipse Temurin 21.0.13.1 at `D:\Program Files D\Eclpise`) + Spring Boot 4.1.3
- **Build Tool:** Project-specific Gradle Wrapper (`gradlew`, Gradle 8.14)
- **Persistence & ORM:** Spring Data JPA + Hibernate 7.x (managed by Spring Boot 4.1.3 BOM)
- **Database Driver:** PostgreSQL JDBC Driver (`org.postgresql:postgresql`) version `42.7.14`
- **Database Migrations:** Flyway 13.13.0 (`spring-boot-starter-flyway` + `org.flywaydb:flyway-database-postgresql:13.13.0`). Tested and verified to execute all project migrations (V1–V5) successfully against PostgreSQL 19.0.
- **Security:** Spring Security 7.0 + stateless JWT filter + BCrypt password hashing + HMAC-SHA-256 OTP verification
- **Validation:** Jakarta Bean Validation (`jakarta.validation-api`)
- **API Documentation:** SpringDoc OpenAPI 3.2.0 (`springdoc-openapi-starter-webmvc-ui:3.2.0`, official Spring Boot 4.x starter; Swagger UI at `/swagger-ui.html`)
- **Scheduling:** Spring `@EnableScheduling` for reservation reaper (15-min TTL) and timeout monitors.

### 5.6 Database Layer
- **Engine:** PostgreSQL 19.0 (Installed and running natively on Windows at `D:\PostgreSQL\19`; Docker Compose is deferred and optional)
- **Connection Pool:** HikariCP
- **Configuration:** Spring Boot datasource configured via environment variables (`SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`)
- **Precision:** All monetary amounts stored as 64-bit integer paise (`BIGINT`).
- **Timezone:** UTC timestamps (`TIMESTAMP WITH TIME ZONE`).
