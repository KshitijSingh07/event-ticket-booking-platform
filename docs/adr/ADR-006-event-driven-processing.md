# ADR-006: Outbox-backed event-driven side effects

- Status: Proposed
- Context: Notifications, analytics and search indexing should not delay booking transactions and must not be lost after a committed booking.
- Decision: Persist outbox records in the same transaction as business state, then publish to a durable broker asynchronously.
- Alternatives: Synchronous calls couple booking availability to downstream systems; direct publish before commit can publish phantom events.
- Consequences: At-least-once delivery requires idempotent consumers and monitoring of outbox/consumer lag.
- Failure considerations: Broker outage retains unpublished rows for retry; poison messages go to a DLQ after bounded retries.
