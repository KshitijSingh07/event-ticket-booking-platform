# ADR-003: Conditional atomic inventory update

- Status: Accepted
- Context: Concurrent bookings must never oversell general admission inventory.
- Decision: Conditional decrement in same PostgreSQL transaction as booking creation; check affected row count.
- Alternatives: Read-then-write is unsafe; Redis-only inventory complicates durability and reconciliation.
- Consequences: Correct row-level serialization; hot events can create lock contention.
- Failure considerations: Roll back on insert failure; bounded retries for transient DB errors.
