# ADR-001: PostgreSQL as primary transactional database

- Status: Accepted
- Context: Inventory decrement, booking creation and cancellation restoration must be atomic and durable.
- Decision: PostgreSQL is source of truth; Prisma provides typed access and migrations.
- Alternatives: MongoDB transactions or separate inventory store. Relational constraints and row locks fit this domain.
- Consequences: Strong integrity; hot event rows can contend and require admission control/capacity planning.
- Failure considerations: Primary failover, replication lag, backups/PITR and connection pool exhaustion.
