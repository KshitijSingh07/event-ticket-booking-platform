# ADR-007: Modular monolith before microservices

- Status: Accepted
- Context: The assessment needs clear domains but does not justify operationally expensive distributed transactions.
- Decision: Keep modules in one deployable application; define extraction seams around auth, event discovery, booking/inventory and notifications.
- Alternatives: Immediate microservices create network hops, deployment burden and consistency complexity.
- Consequences: Simple transactions and local development; modules must avoid cross-domain database shortcuts.
- Failure considerations: Extract only when independent scaling, team ownership or failure isolation is supported by measured evidence.
