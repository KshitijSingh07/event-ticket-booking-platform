# ADR-008: Payment provider abstraction and idempotent workflow

- Status: Proposed; not implemented in executable booking path
- Context: Payment outcomes can be delayed, duplicated or ambiguous after network timeouts.
- Decision: Production design uses a provider interface, durable payment attempt, signed webhook verification, idempotent state transitions, reconciliation and refund tracking. A local deterministic mock can simulate success/failure/timeout without claiming real payment integration.
- Alternatives: Trusting browser success is insecure; synchronous payment calls inside DB transactions hold locks too long.
- Consequences: More workflow states and operational reconciliation, but no silent mismatch between payment and booking.
- Failure considerations: Unknown payment result stays pending until provider query/webhook reconciliation; do not blindly retry charges.
