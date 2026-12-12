# Capacity estimation — 20 million DAU

This is an assumption-driven sizing exercise, not a benchmark or production capacity claim. The local application has not been load-tested at this scale.

## Workload model

Formulae:

- Daily API requests = DAU × average API calls per user per day.
- Average RPS = daily API requests ÷ 86,400 seconds.
- Peak RPS = average RPS × peak multiplier.
- Design RPS = peak RPS × 3.
- In-flight requests ≈ RPS × average request latency (Little's Law).

| Scenario | Calls/user/day | Requests/day | Average RPS | Peak multiplier | Peak RPS | 3× design RPS |
|---|---:|---:|---:|---:|---:|---:|
| Conservative | 20 | 400,000,000 | 4,630 | 4× | 18,519 | 55,556 |
| Expected | 35 | 700,000,000 | 8,102 | 6× | 48,611 | 145,833 |
| Aggressive | 60 | 1,200,000,000 | 13,889 | 8× | 111,111 | 333,333 |

Expected booking-attempt assumption: 1.5% of API requests. This yields 10.5M attempts/day, about 122 average attempts/s, about 729 peak attempts/s at 6×, and about 2,188 design attempts/s after the 3× multiplier. Successful bookings/s are lower and depend on inventory, payment outcomes, contention and validation.

## Concurrency and bandwidth

At expected design throughput of 145,833 RPS and 250 ms mean request latency, estimated in-flight requests are approximately 36,458. This is not the same as concurrent users. A separate illustrative assumption of 5% of 20M DAU simultaneously active gives 1M concurrent users.

With average request size 1.2 KB and response size 8 KB, expected design ingress is approximately 175 MB/s and egress approximately 1.17 GB/s (decimal units), before protocol overhead, compression, TLS and caching. These values are sensitive to API mix and cache hit rate.

## Storage

An illustrative 10M bookings/day at 1 KB logical row size implies 10 GB/day and 300 GB per 30 days before indexes, WAL, replicas, backups, audit/outbox rows and retention overhead. Actual storage must be measured from production-like rows and index sizes.

## Database and component sizing implications

- Browse traffic is read-heavy and can use CDN/cache and carefully selected read replicas.
- Inventory allocation, booking confirmation, cancellation and idempotency must use the authoritative primary database.
- A stateless API can scale horizontally only while PostgreSQL connection pools, write throughput, locks and network capacity remain within tested limits.
- A hot event concentrates writes on one inventory row; a waiting room and per-event admission control may be required even when aggregate database capacity appears sufficient.
- A 3× API throughput target does not imply PostgreSQL can sustain 3× writes. Capacity must be calculated and load-tested independently for each dependency.
- During an availability-zone loss, remaining zones need explicit spare capacity; this is not automatically guaranteed by a 3× traffic multiplier.

## Sensitivity

For the expected scenario, increasing calls/user/day from 35 to 45 raises average requests/day from 700M to 900M and average RPS from about 8,102 to 10,417. Increasing the peak multiplier from 6× to 8× raises peak RPS from about 48,611 to 83,333 and 3× design RPS from about 145,833 to 250,000. The traffic mix and booking-attempt fraction may change independently of browse RPS.

## Cost model

No vendor quote is asserted. A defensible monthly INR/USD range requires a chosen cloud region, managed PostgreSQL tier and HA mode, API compute sizing, Redis/Kafka topology, CDN egress, backup retention, observability retention, support tier and discount assumptions. Estimate each line item as `instances × hours × unit price`, plus storage, IOPS, backup and data-transfer charges; price the primary and failover capacity separately. Obtain current region-specific prices before presenting a monetary budget.
