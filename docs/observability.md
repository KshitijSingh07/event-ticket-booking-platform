# Observability plan and implementation status

## Current implementation

- `GET /api/health` returns API process health and a timestamp.
- Express errors are centrally mapped to JSON responses.
- Unexpected errors are written to the server console.
- No Prometheus exporter, Grafana dashboard, OpenTelemetry tracing, structured JSON logger or alerting integration is currently configured.

## Metrics to add

- HTTP request rate, error rate and p50/p95/p99 latency by route/status.
- Booking attempts, confirmed bookings, conflicts, cancellations and cancellation failures.
- Inventory contention and remaining-seat distributions for hot events.
- Payment initiated/succeeded/failed/pending and webhook duplicate rate when payment is implemented.
- PostgreSQL pool usage, query latency, lock waits, deadlocks, replication lag and storage growth.
- Cache hit ratio and broker/outbox/consumer lag when those components are enabled.

## Logging and tracing

Use structured JSON logs with request ID, correlation ID, route, status, latency, user ID where justified, booking ID and event ID. Never log credentials, tokens, card details or raw sensitive payloads. Propagate trace context across API, database and asynchronous consumers. Define retention and access controls.

## Alerting and SLOs

The HLD's proposed latency and availability targets are planning objectives only. Establish alerts from measured baselines and error budgets; test alert delivery and incident runbooks. No production SLO attainment is claimed.
