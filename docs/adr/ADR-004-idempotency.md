# ADR-004: Idempotent booking and cancellation

- Status: Accepted for booking; cancellation uses conditional state transition.
- Context: Clients/proxies may retry after timeouts.
- Decision: Require client idempotency key, enforce unique persistence; cancellation updates only CONFIRMED rows.
- Alternatives: In-memory deduplication is not durable across instances/restarts.
- Consequences: Safe retries and replay; production should also compare request hash and define retention policy.
- Failure considerations: Reusing a key with a different payload must be rejected (request-hash validation remains hardening work).
