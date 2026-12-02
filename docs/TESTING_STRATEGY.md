# QuickKart — Testing Strategy & Quality Assurance Plan (Refined)

## 1. Testing Pyramid & Verification Targets

```mermaid
pie title Test Target Allocation
    "Unit Tests (Domain, Pricing, Algorithmic Scoring)" : 50
    "Integration Tests (APIs, Security, DB Constraints)" : 30
    "Concurrency & Race Condition Benchmarks" : 10
    "End-to-End Orchestration Flows" : 10
```

---

## 2. High-Concurrency Stock Reservation Test

To prove that concurrent checkouts cannot oversell inventory:

### 2.1 Test Design (`InventoryConcurrencyTest.java`)
- **Initial Condition:** Product $P_{test}$ at Store $S_{demo}$ has $Q_{on\_hand} = 2$ and $Q_{reserved} = 0 \implies Q_{available} = 2$.
- **Execution:**
  - 10 concurrent threads spawned via `ExecutorService(10)` synchronized with `CountDownLatch(1)`.
  - Each thread attempts to place an order requesting 1 unit of $P_{test}$ within an isolated transaction.
- **Assertions:**
  - Exactly 2 threads complete with HTTP `201 Created` / order status `PLACED`.
  - Exactly 8 threads fail with HTTP `409 Conflict` (`INSUFFICIENT_STOCK`).
  - Final database state: `on_hand_quantity = 2`, `reserved_quantity = 2`, `available_quantity = 0`.
  - No database deadlock errors encountered (verified by lock ordering on `product_id ASC`).

---

## 3. Algorithmic Contribution Benchmark & Evaluation Methodology

Both benchmark suites enforce strict scientific rigor by executing candidate algorithms against baseline algorithms on **identical synthetic datasets, identical initial system states, and a fixed deterministic pseudorandom seed (`Random(42L)`)**.

### 3.1 Algorithm 1: Intelligent Store Selection Evaluation

- **Test Harness (`StoreSelectionBenchmarkTest.java`):**
  - Uses fixed seed `42L` to generate 5 simulated dark stores in a $10\text{ km} \times 10\text{ km}$ urban grid with predefined queue loads and picking latencies.
  - Generates a deterministic sequence of 200 customer checkout requests with reproducible coordinates and multi-item baskets.
  - **Identical Input Execution:** Both the baseline and the intelligent algorithm evaluate the exact same 200 orders sequentially against identical initial and evolving inventory/queue states.
- **Comparative Baselines:**
  1. **Baseline 1 (Greedy Nearest):** Selects store strictly based on minimum Haversine distance, ignoring queue congestion.
  2. **Intelligent Selection:** Evaluates $Score(s) = 0.50 \cdot \widetilde{D} + 0.30 \cdot \widetilde{Q} + 0.20 \cdot \widetilde{P}$ subject to full basket availability.
- **Evaluation Metrics:**
  - **Average Turnaround Latency (mins):** Total time from order placed to order packed.
  - **Store Queue Load Variance ($\sigma^2_{queue}$):** Standard deviation of active orders across dark stores (measures load balancing).
  - **Algorithm Execution Latency (ms):** Mean time to evaluate 50 candidate stores (target $< 10\text{ ms}$).

### 3.2 Algorithm 2: Delivery Partner Allocation Evaluation

- **Test Harness (`DeliveryAllocationBenchmarkTest.java`):**
  - Uses fixed seed `42L` to simulate 20 delivery partners roaming within an active delivery sector with predefined initial locations, historical on-time ratios, and idle durations.
  - Generates a deterministic sequence of 50 sequential dispatch requests from dark stores.
  - **Identical Input Execution:** Both the baseline and the intelligent algorithm process the exact same sequence of 50 dispatch events under identical candidate fleet states.
- **Comparative Baselines:**
  1. **Baseline 1 (First-Available Nearest):** Assigns the nearest online driver without considering idle duration or efficiency.
  2. **Intelligent Allocation:** Evaluates $Priority(p) = 0.50 \cdot (1 - \frac{Dist}{R}) + 0.30 \cdot Efficiency + 0.20 \cdot IdleFactor$ with atomic 30s reservation locking.
- **Evaluation Metrics:**
  - **Average Partner-to-Store Transit Distance (km).**
  - **Assignment Offer Acceptance Rate (%).**
  - **Workload Fairness (Gini Coefficient):** Distribution of deliveries among active drivers (target $< 0.25$, indicating equitable distribution).
  - **Dispatch Latency (ms):** Execution time of candidate selection query.

---

## 4. End-to-End Demonstration Scenario

The complete academic evaluation scenario validates all 4 clients against the single backend:
1. Admin creates 2 stores and 35 catalogue products with initial stock.
2. Customer registers, sets Koramangala address, browses products, adds 2 milk and 1 bread to cart.
3. Customer requests quote, applies coupon `WELCOME50`, and completes simulated checkout.
4. Backend locks stock atomically (strictly in ascending product-ID order) and transitions order to `PLACED`.
5. Store Manager receives order on web dashboard, starts picking, scans items, marks packed (`READY_FOR_PICKUP`), and generates pickup token `PK-714`.
6. Dispatch algorithm selects online delivery partner; partner accepts assignment within 30 seconds.
7. Partner arrives at store, presents token `PK-714`; store staff confirms handover (`PICKED_UP`); stock is deducted.
8. Partner marks `OUT_FOR_DELIVERY`; 6-digit OTP `639104` appears on customer mobile screen.
9. Partner arrives at customer location, inputs OTP `639104`; backend verifies keyed HMAC-SHA-256 hash using server-side secret.
10. Order completes as `DELIVERED`; partner earning updated; admin dashboard reflects completed transaction.
