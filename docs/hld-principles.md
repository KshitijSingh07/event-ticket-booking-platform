# Nine HLD principles — decision and trade-off register

The decisions below distinguish the executable local modular monolith from the target architecture. CDN/WAF, multi-AZ deployment, Redis, Kafka, replicas, payment, waiting room and Prometheus/Grafana are design options, not deployed components in this repository.

## 1. Load and scalability

- Requirement: absorb normal, peak, viral-event and 3× design traffic.
- Decision: keep API stateless; place multiple instances behind a load balancer in the target deployment; PostgreSQL remains inventory authority.
- Alternatives: sticky in-memory sessions, immediate microservices, or a single large stateful server.
- Benefits: horizontal app scaling and straightforward rolling deployment.
- Disadvantages: database and hot-row limits remain; JWT revocation/refresh needs explicit design.
- Cost/performance: more API replicas add compute and DB connections; pool limits and admission control must scale together.
- Failure/mitigation: instance loss is handled by health checks and load balancing; DB saturation requires backpressure and controlled booking admission.
- Test: burst, instance-kill, pool-exhaustion, AZ-loss and hot-event tests.

## 2. Performance

- Requirement: low p50/p95/p99 for browse, detail and booking.
- Decision: index event start/category and booking lookup paths; paginate bounded results; cache only non-authoritative event metadata in the target design.
- Alternatives: no cache, broad denormalization, or a dedicated search engine from day one.
- Benefits: lower repeated read load and predictable query paths.
- Disadvantages: invalidation complexity and possible stale metadata; the current search is PostgreSQL contains matching.
- Cost/performance: Redis/OpenSearch add fixed cost and operations but can reduce repeated DB reads.
- Failure/mitigation: cache outage bypasses cache; query timeouts and rate limits protect the primary.
- Test: query plans, cache hit ratio, p50/p95/p99, mixed browse/search load.

## 3. Availability

- Requirement: maintain browse and booking service during instance or zone failure.
- Decision: target multi-AZ API and managed PostgreSQL failover; the local Compose stack is single-node.
- Alternatives: single region/single AZ, or active-active multi-region.
- Benefits: reduced single-zone risk.
- Disadvantages: cross-zone data and standby capacity increase cost and complexity.
- Cost/performance: synchronous replication can increase write latency; warm standby adds ongoing cost.
- Failure/mitigation: fail over to healthy API/DB nodes; disable booking rather than accept writes against an uncertain primary.
- Test: instance kill, zone failover, DNS/connection recovery and restore drills.

## 4. Reliability

- Requirement: retries and downstream failures must not duplicate bookings or silently lose side effects.
- Decision: persistent idempotency keys and conditional state transitions in the current booking path; target design adds outbox, bounded retries, DLQ and reconciliation.
- Alternatives: in-memory deduplication or blind retries.
- Benefits: retry safety and explicit recovery paths.
- Disadvantages: idempotency retention, key reuse and reconciliation need policy.
- Cost/performance: extra writes and unique-index checks add small transaction work; broker/outbox add operations cost.
- Failure/mitigation: duplicate request replays stored result; unknown payment result remains pending until provider reconciliation.
- Test: duplicate/reordered requests, retry storm, broker outage and duplicate webhook.

## 5. Consistency

- Requirement: inventory and confirmed bookings must not oversell.
- Decision: PostgreSQL ACID transaction with conditional decrement and conditional cancellation state transition; strong consistency on the primary.
- Alternatives: read-then-write, Redis-only inventory, or eventual consistency for booking.
- Benefits: durable serialization point and rollback semantics.
- Disadvantages: hot-event row contention limits throughput.
- Cost/performance: row locks reduce concurrency on the same event but preserve correctness.
- Failure/mitigation: retry only transient failures with the same idempotency key; route inventory reads to primary.
- Test: final-seat races, 1,000 bounded-inventory attempts, cancellation race, rollback and invariant queries.

## 6. Durability

- Requirement: confirmed bookings survive process/zone failure and can be recovered.
- Decision: PostgreSQL persistent storage; target production uses WAL archiving, backups, PITR and tested replicas.
- Alternatives: ephemeral storage or asynchronous-only backups.
- Benefits: transaction log and recovery mechanisms.
- Disadvantages: backup retention and replication cost; asynchronous replica may lose recent writes.
- Cost/performance: synchronous replication can add commit latency; PITR requires storage and operational drills.
- Failure/mitigation: restore to a known point, reconcile payment provider state, and keep explicit RPO/RTO.
- Test: backup restore, WAL recovery, failover and integrity checks.

## 7. Security

- Requirement: protect credentials, personal data, admin operations and booking ownership.
- Decision: bcrypt password hashing, JWT authentication, RBAC, Zod validation, Helmet, CORS allowlist, rate limiting and parameterized Prisma queries.
- Alternatives: opaque sessions or external identity provider; WAF/MFA are target hardening.
- Benefits: server-side authorization and reduced common web risks.
- Disadvantages: access-token revocation and refresh-token rotation are not yet implemented in this version.
- Cost/performance: hashing and rate limiting consume CPU; WAF/MFA add cost and user friction.
- Failure/mitigation: rotate secrets, throttle abuse, avoid logging tokens, and fail closed on invalid auth.
- Test: unauthorized/forbidden tests, dependency scanning, penetration testing and secret scans.

## 8. Cost

- Requirement: achieve useful capacity without premature distributed-system spend.
- Decision: modular monolith and PostgreSQL first; add Redis, broker, replicas and waiting room only when measurements justify them.
- Alternatives: full microservices and multi-region from day one.
- Benefits: lower operational baseline and fewer distributed failure modes.
- Disadvantages: single deployable has shared failure domain and eventual scaling limits.
- Cost impact: compute, DB, storage, IOPS, replicas, cache, broker, CDN egress, backups and monitoring all scale differently. A provider-specific INR budget is not included until region and service tiers are selected.
- Failure/mitigation: budget alerts, autoscaling caps, retention policies and cost/performance reviews.
- Test: cost per successful booking and per million browse requests using measured load.

## 9. Maintainability

- Requirement: enable safe change, debugging and future scale.
- Decision: typed modules, Prisma migrations, centralized errors, API contract, ADRs, CI and automated tests.
- Alternatives: unstructured single-file application or premature microservices.
- Benefits: clear domain boundaries and easier local development.
- Disadvantages: current routes still contain some orchestration logic; repository/service separation and API schema generation need further work.
- Cost/performance: modularity adds small code structure overhead but lowers change risk.
- Failure/mitigation: schema/API drift addressed by migrations, CI and contract tests.
- Test: typecheck, coverage, integration/E2E tests, migration checks and architecture review.
