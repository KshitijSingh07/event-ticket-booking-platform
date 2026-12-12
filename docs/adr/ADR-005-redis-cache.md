# ADR-005: Redis as optional read cache

- Status: Proposed
- Context: Event metadata reads may dominate traffic at scale; caching reduces repeated database reads.
- Decision: Use Redis cache-aside for public event metadata with short TTL, jitter and invalidation on mutation. PostgreSQL remains authoritative.
- Alternatives: No cache is simpler but raises read load; CDN-only does not cover personalized/API response patterns.
- Consequences: Lower read latency/load at cost of staleness and an extra dependency. Core booking remains available without Redis.
- Failure considerations: Redis outage bypasses cache; stampedes are mitigated with coalescing and TTL jitter. Never use Redis as inventory truth.
