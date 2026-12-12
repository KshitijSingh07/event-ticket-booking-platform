# System and workflow diagrams

The diagrams distinguish current executable paths from proposed production infrastructure. Target-only components are labelled as such.

## 1. System context

```mermaid
flowchart LR
 User[Attendee] --> Web[Encore Web SPA]
 Admin[Event Admin] --> Web
 Web --> API[Encore REST API]
 API --> DB[(PostgreSQL)]
 API -. target .-> Pay[Payment Provider]
 API -. target .-> Broker[Message Broker]
```

The current application includes the SPA, REST API and PostgreSQL. Payment and broker connections are not implemented.

## 2. Current container architecture

```mermaid
flowchart TB
 Browser[Browser] --> Nginx[Nginx static SPA]
 Nginx --> React[React + Vite build]
 React --> API[Express API]
 API --> Prisma[Prisma ORM]
 Prisma --> PG[(PostgreSQL 16)]
```

Docker Compose runs the frontend, backend and PostgreSQL containers.

## 3. Target deployment architecture

```mermaid
flowchart TB
 User[Users in India] --> CDN[CDN + WAF]
 CDN --> LB[Regional Load Balancer]
 LB --> API1[Stateless API instances]
 LB --> API2[Stateless API instances]
 API1 --> Primary[(PostgreSQL Leader)]
 API2 --> Primary
 Primary --> Replica[(Read Replica)]
 API1 -. optional .-> Redis[(Redis HA)]
 API2 -. optional .-> Redis
 API1 -. outbox .-> Broker[Durable Broker]
 Broker --> Worker[Notification / Search Workers]
```

This is a target topology, not the Compose deployment.

## 4. Request lifecycle

```mermaid
sequenceDiagram
 participant B as Browser
 participant N as Nginx
 participant A as Express API
 participant P as Prisma
 participant D as PostgreSQL
 B->>N: HTTPS page/API request
 N-->>B: SPA assets (page request)
 B->>A: JSON REST request + JWT when required
 A->>A: Helmet, CORS, rate limit, auth and validation middleware
 A->>P: Typed query/transaction
 P->>D: SQL
 D-->>P: Result
 P-->>A: Domain data
 A-->>B: JSON response
```

## 5. Authentication sequence

```mermaid
sequenceDiagram
 participant U as User
 participant W as Web SPA
 participant A as Auth API
 participant DB as PostgreSQL
 U->>W: Submit email/password
 W->>A: POST /auth/login
 A->>DB: Find normalized email
 DB-->>A: Password hash + role
 A->>A: bcrypt compare + sign JWT
 A-->>W: User profile + access token
 W->>W: Store token for current browser session
 W-->>U: Navigate to event discovery
```

The current client stores its access token in localStorage. Refresh-token rotation is not implemented; production hardening should prefer secure, HttpOnly refresh cookies and a revocation strategy.

## 6. Event discovery sequence

```mermaid
sequenceDiagram
 participant U as User
 participant W as SPA
 participant A as Events API
 participant DB as PostgreSQL
 U->>W: Search/filter events
 W->>A: GET /events/search?q&category&from&to&minPrice&maxPrice
 A->>DB: Query upcoming events with filters
 DB-->>A: Ordered events (maximum 100)
 A-->>W: { events }
 W-->>U: Render event cards and detail/booking modal
```

## 7. Booking sequence (current immediate-confirmation path)

```mermaid
sequenceDiagram
 participant C as Client
 participant A as API
 participant D as PostgreSQL
 C->>A: POST /events/:id/book + Idempotency-Key
 A->>D: Lookup prior key and validate event
 A->>D: Begin transaction
 A->>D: Conditional inventory decrement
 D-->>A: affected rows = 1
 A->>D: Insert booking + price snapshot
 A->>D: Commit
 A-->>C: 201 confirmed booking
```

## 8. Payment workflow (target design only)

```mermaid
sequenceDiagram
 participant C as Client
 participant B as Booking API
 participant DB as PostgreSQL
 participant P as Payment Adapter
 participant G as Mock/Real Gateway
 C->>B: Request temporary hold
 B->>DB: Create HELD reservation + expiry
 B-->>C: Hold ID + expiry
 C->>B: Initiate payment (idempotency key)
 B->>P: Charge/authorize request
 P->>G: Provider operation
 G-->>P: Success/failure/timeout
 P-->>B: Normalized provider result
 B->>DB: Persist payment event and transition
 B-->>C: Pending/confirmed/failed state
```

No hold/payment endpoint or provider adapter is currently wired into the application.

## 9. Cancellation sequence

```mermaid
sequenceDiagram
 participant C as Client
 participant A as API
 participant D as PostgreSQL
 C->>A: POST /bookings/:id/cancel + key
 A->>D: Find booking and event
 A->>A: Verify owner and event has not started
 A->>D: Conditional CONFIRMED -> CANCELLED
 A->>D: Restore inventory in same transaction
 A->>D: Commit
 A-->>C: Cancelled booking
```

## 10. Database ER diagram (current schema)

```mermaid
erDiagram
 USER ||--o{ BOOKING : creates
 EVENT ||--o{ BOOKING : receives
 USER { string id PK string name string email UK string passwordHash enum role }
 EVENT { string id PK string eventCode UK string name string venue string category datetime startsAt int pricePaise int availableSeats int totalSeats }
 BOOKING { string id PK string userId FK string eventId FK int tickets int unitPricePaise int totalPaise enum status string idempotencyKey UK string cancellationIdempotencyKey UK }
 AUDIT_LOG { string id PK string actorId string action string resourceType string resourceId json metadata }
```

## 11. Current booking state machine

```mermaid
stateDiagram-v2
 [*] --> CONFIRMED: immediate booking transaction
 CONFIRMED --> CANCELLED: owner cancels before event start
 CANCELLED --> [*]
```

The target payment state machine adds HELD, PENDING_PAYMENT, EXPIRED, RELEASED, REFUND_PENDING and REFUNDED; those states are not in the current Prisma enum.

## 12. Failure recovery

```mermaid
flowchart TD
 Start[Request fails or times out] --> Key{Idempotency key supplied?}
 Key -->|Yes| Replay[Retry same operation with same key]
 Key -->|No| Manual[Inspect operation state before retry]
 Replay --> DB{Database committed?}
 DB -->|Yes| Result[Return stored operation result]
 DB -->|No| Retry[Retry transaction safely]
 Retry --> DB
 Manual --> Ops[Reconcile state and support logs]
```

## 13. Leader-follower replication (target)

```mermaid
flowchart LR
 API[API] -->|writes + critical reads| Leader[(PostgreSQL Leader)]
 Leader -->|WAL stream| Follower[(Read Follower)]
 Reports[Reporting / browse reads] --> Follower
```

Booking allocation and confirmation must never depend on a lagging follower.

## 14. Event-driven architecture (target)

```mermaid
flowchart LR
 API[Booking API] --> TX[(PostgreSQL transaction)]
 TX --> Outbox[Outbox row]
 Publisher[Outbox publisher] --> TX
 Publisher --> Broker[Kafka / durable broker]
 Broker --> Notify[Notification consumer]
 Broker --> Search[Search indexing consumer]
 Broker --> Analytics[Analytics consumer]
```

The current schema does not yet include an outbox table or publisher; this is the target reliability pattern.
