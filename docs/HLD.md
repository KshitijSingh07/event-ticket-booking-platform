# High-Level Design — Encore Event Ticket Booking

## 1. Executive summary

Encore is a responsive event-discovery and ticket-booking application for the Indian market. The executable assessment implementation is a modular monolith: React/Vite client, TypeScript/Express API, Prisma ORM and PostgreSQL. PostgreSQL is authoritative for event inventory and bookings. The architecture is deliberately simpler than a production 20-million-DAU deployment; the scale target is a design exercise, not a measured result.

## 2. Requirements and assumptions

Functional scope: registration/login, event browse/search, admin event lifecycle, seat top-up, booking, personal booking history and cancellation. Business invariants: unique event code, positive integer ticket count, no past-event booking, no overselling, owner-only cancellation, cancellation before event start and no double restoration.

Assumptions: general-admission inventory only; booking limit 10 tickets/request (enforced by the API); prices stored as integer paise and snapshotted at booking; timestamps stored UTC; current booking endpoint confirms immediately without charging. A deterministic mock payment-provider adapter exists as an isolated unit-testable boundary, but it is not wired to the booking lifecycle. Production payment introduces HELD/PENDING_PAYMENT before CONFIRMED. Event deletion is blocked when booking history exists. JWT access tokens are short-lived; refresh-token rotation is a production hardening item.

## 3. Workload model for 20M DAU

Illustrative sizing, not telemetry. Daily requests = DAU × calls/user/day. Average RPS = daily requests / 86,400. Peak RPS = average RPS × peak multiplier. Design RPS = peak RPS × 3.

| Scenario | Calls/user/day | Daily requests | Average RPS | Peak multiplier | Peak RPS | 3x design RPS |
|---|---:|---:|---:|---:|---:|---:|
| Conservative | 20 | 400M | 4,630 | 4x | 18,519 | 55,556 |
| Expected | 35 | 700M | 8,102 | 6x | 48,611 | 145,833 |
| Aggressive | 60 | 1.2B | 13,889 | 8x | 111,111 | 333,333 |

If 1.5% of daily API calls are booking attempts, expected average booking attempts are about 121.5 TPS; 6x peak is about 729 attempts/s and 3x design is about 2,187/s. Successful bookings/s will be lower due to contention, inventory, payment outcomes and validation. DAU is not concurrent users. By Little's Law, in-flight requests ≈ arrival rate × mean response time. At 145,833 RPS and 250 ms mean latency, expected in-flight requests are about 36,458. A planning assumption of 5% of DAU simultaneously active yields 1M concurrent users; this is independent of RPS.

Assume 1.2 KB average request and 8 KB average response in expected scenario: at design RPS ingress is about 175 MB/s and egress about 1.17 GB/s before overhead/compression. Illustrative 10M bookings/day × 1 KB logical row is 10 GB/day or 300 GB/30 days before indexes, WAL, replicas and backups. Each additional 10 API calls/user/day adds 200M requests/day or ~2,315 average RPS. Raising expected peak multiplier 6x→8x increases peak 48.6k→64.8k RPS and 3x design 145.8k→194.4k RPS.

Traffic scenarios: normal weekday; evening/weekend browsing; presales and cricket/movie releases with hot-event skew; sudden viral event with bot traffic and inventory contention. Use CDN for static assets, cache public event metadata, queue noncritical side effects, per-event admission limits and a waiting room. Never cache authoritative inventory decisions.

## 4. Architecture

```mermaid
flowchart LR
 U[Web / Mobile] --> CDN[CDN + WAF]
 CDN --> LB[Regional Load Balancer]
 LB --> API[Stateless API Instances]
 API --> PG[(PostgreSQL Primary)]
 PG --> RO[(Read Replicas)]
 API -. optional .-> R[(Redis Cache)]
 API --> OB[Transactional Outbox]
 OB --> MQ[Durable Broker]
 MQ --> N[Notifications]
 MQ --> A[Analytics]
 API --> PAY[Payment Adapter]
```

Current repository runs a single Express API and PostgreSQL. Redis, broker, replicas, CDN/WAF and real payment provider are target architecture components, not claimed implemented. Modules: Auth, Events, Inventory, Bookings, Payment adapter, Notifications, Admin, Observability. Keep one deployable modular monolith until independent scaling/ownership justifies service extraction.

## 5. Database and consistency

PostgreSQL is selected because inventory allocation and cancellation restoration require atomic durable relational transactions. Prisma schema defines User, Event, Booking and AuditLog. Unique constraints cover email, event code and idempotency key. Booking stores unit and total price snapshots in integer paise. Indexes support event start ordering, category/start filters, name lookup, personal booking history and event/status lookup.

```mermaid
erDiagram
 USER ||--o{ BOOKING : creates
 EVENT ||--o{ BOOKING : receives
 USER { uuid id PK string email UK enum role }
 EVENT { uuid id PK string eventCode UK datetime startsAt int pricePaise int availableSeats }
 BOOKING { uuid id PK uuid userId FK uuid eventId FK int tickets int totalPaise enum status string idempotencyKey UK }
```

Reservation transaction: (1) read event and validate future start; (2) conditional decrement `UPDATE Event SET availableSeats = availableSeats - n WHERE id = ? AND availableSeats >= n AND startsAt > now()`; (3) require exactly one affected row; (4) insert booking with snapshotted price; (5) commit. Insert failure rolls back decrement. The conditional update is the serialization point; competing updates to the same row are serialized by PostgreSQL row locks. READ COMMITTED is sufficient for this conditional update pattern; stronger isolation does not replace explicit invariants. Cancellation conditionally transitions CONFIRMED→CANCELLED and restores inventory in the same transaction. Only one concurrent cancellation can win.

Read replicas serve suitable browse/report traffic only. Inventory, confirmation and read-your-writes use primary; replica lag must never authorize booking. WAL archiving, automated backups and PITR require restore drills. Connection pools must be sized across all replicas and workers.

## 6. Booking state and payment evolution

```mermaid
stateDiagram-v2
 [*] --> CONFIRMED: current kata atomic booking
 CONFIRMED --> CANCELLED: owner cancels before event
 state ProductionPayment {
  [*] --> HELD
  HELD --> CONFIRMED: verified payment success
  HELD --> RELEASED: failure or expiry
  CONFIRMED --> REFUND_PENDING: eligible cancellation
  REFUND_PENDING --> REFUNDED: provider confirms refund
 }
```

Production payment: create expiring HELD reservation; initiate provider payment with idempotency; verify signed webhook server-side; transition exactly once; release failed/expired holds. Reconciliation compares provider settlement and local state. Persist outbox row in same DB transaction as state change; publish asynchronously. Consumers are idempotent because delivery is at least once.

## 7. Nine HLD principles and trade-offs

The detailed requirement/decision/alternative/benefit/disadvantage/cost/performance/failure/test analysis is in `docs/hld-principles.md`.

| Principle | Decision | Alternative / trade-off | Failure + mitigation | Test strategy |
|---|---|---|---|---|
| Load/scalability | Stateless API behind LB; horizontal app scaling | Stateful sessions simpler but sticky; JWT eases scale but revocation is harder | Hot event: admission control, queue, backpressure | load/burst and instance-kill tests |
| Performance | CDN/cache metadata, indexes, pagination, pooling | Cache faster but can be stale; search index adds sync complexity | Stampede: coalescing, TTL jitter, stale-while-revalidate | p50/p95/p99, query plans, hit ratio |
| Availability | Multi-AZ API and DB failover | Multi-region active-active costs more | AZ loss: headroom, failover runbook, graceful degradation | AZ failover drill |
| Reliability | Idempotency, bounded retries, circuit breakers, DLQ, reconciliation | Do not assume exactly-once delivery | Duplicate event: unique IDs and state guards | duplicate/reordered event tests |
| Consistency | Strong DB transactions for inventory; eventual search/analytics | Strong consistency increases contention | stale cache/replica: critical reads use primary | concurrent final-seat test |
| Durability | WAL, backups, PITR, synchronous replication where needed | Sync replication raises latency; async has nonzero RPO | primary loss: promote replica, restore, reconcile | restore/failover drills |
| Security | TLS, JWT, RBAC, adaptive password hash, WAF/rate limits, audit | Controls add friction/cost | credential stuffing/bots: throttling, risk scoring, MFA admins | authz tests, scans, pen test |
| Cost | Modular monolith first; scale measured bottlenecks | Microservices/multi-region raise baseline cost | cost spike: budgets, autoscaling caps, retention | cost/performance test |
| Maintainability | Modules, typed DTOs, migrations, CI, ADRs | Abstraction adds code overhead | API/schema drift: versioning and migration checks | typecheck, tests, architecture review |

Proposed—not measured—SLOs: cached browse p95 <200 ms; event detail p95 <250 ms; booking p95 <500 ms under non-contentious normal load and p99 <1.5 s; initial availability 99.9%, with 99.95% requiring stronger HA and operational maturity.

## 8. Cache, search, messaging and waiting room

Redis may cache event metadata with cache-aside, short TTL and jitter. Invalidate on mutations. Redis is never inventory authority. OpenSearch can index title/venue/category/description; PostgreSQL remains source of truth and outbox-driven indexing may lag briefly. Kafka/managed broker partitions by event or booking identifier where ordering matters; consumer groups scale notifications/analytics; use bounded retries, DLQ, lag alerts and idempotent consumers.

Waiting room issues signed queue tokens, applies documented FIFO/priority policy, expires stale entries and admits controlled users/event/second. Reconnect preserves queue identity without cross-user token replay. Bot controls apply before admission. During overload, browsing can remain available while booking admission is throttled.

## 9. Security and India considerations

Hash passwords with adaptive algorithms; never log credentials/tokens. Enforce server-side admin authorization, validation, CORS allowlist, Helmet headers, rate limits and payload limits. Use TLS and encrypted storage; secrets belong in a secret manager. Payment card data belongs with a PCI-compliant provider; do not store PAN/CVV. Review applicable Indian privacy requirements including DPDP Act and RBI payment-system requirements with qualified counsel/providers before launch. This is not legal advice.

## 10. Deployment, operations and cost

Target: stateless API containers across at least two AZs behind LB; managed PostgreSQL with backups/failover/pooling; add Redis/broker only when justified; CDN for static assets. Autoscale on CPU, request concurrency and queue depth while maintaining spare capacity for AZ loss. Database capacity must be sized independently; app autoscaling does not create DB write throughput. No vendor quote is asserted; cost depends on region, HA topology, storage, egress, observability retention and peak reservations. Build a provider-specific model after workload and region are fixed.

## 11. Failure analysis

| Failure | Impact | Response |
|---|---|---|
| API instance crash | In-flight request may fail | LB health checks; retry only idempotent requests |
| DB primary unavailable | Booking writes unavailable | Failover; disable booking until authoritative primary restored |
| Redis unavailable | More DB reads | Bypass cache; rate-limit/protect DB |
| Broker unavailable | Delayed notifications/indexing | Persist outbox; retry publisher |
| Payment timeout | Ambiguous outcome | Keep pending; query provider/reconcile; do not blindly charge again |
| Duplicate webhook | Duplicate transition risk | Verify signature/event ID; unique constraint/idempotent transition |
| Hot event contention | Elevated latency | Waiting room, per-event admission, bounded retries |
| Replica lag | Stale reads | Route critical reads to primary |

## 12. Supporting design documents

See `docs/capacity-estimation.md` for the workload formulae and sensitivity analysis, `docs/database-design.md` for the data dictionary, `docs/security.md` for the security model, `docs/deployment.md` for local/target operations, and `docs/observability.md` for metrics and tracing.

## 13. Evolution path

Harden modular monolith and collect metrics; add real payment/outbox/notification workers and Redis; add CDN/WAF/waiting room/OpenSearch for measured hot paths; add replicas/partitioning/multi-AZ drills; extract services only when independent scaling or ownership justifies operational complexity.
