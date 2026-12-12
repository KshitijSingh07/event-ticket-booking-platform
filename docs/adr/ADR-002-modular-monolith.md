# ADR-002: Modular monolith first

- Status: Accepted
- Context: Assessment scope and early product stage do not justify distributed service operations.
- Decision: Auth, events, inventory and bookings are modules in one deployable API.
- Alternatives: Immediate microservices add network failures, distributed transactions, CI/CD and observability overhead.
- Consequences: Simple local setup and ACID transaction boundaries; extract only when ownership/scale justifies it.
- Failure considerations: Process failure affects all modules; run stateless replicas and isolate async work later.
