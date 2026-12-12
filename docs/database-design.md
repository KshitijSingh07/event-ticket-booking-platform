# Database design

## Technology and invariants

PostgreSQL is the durable source of truth. Prisma manages the schema and migrations. Monetary values are stored as integer paise to avoid floating-point rounding. The current schema is a general-admission inventory model; it does not model assigned seats, payment attempts, temporary holds, or waitlists.

## Entities

### User

- `id`: UUID primary key.
- `name`: display name.
- `email`: unique, normalized to lowercase at registration.
- `passwordHash`: bcrypt hash; plaintext passwords are never persisted.
- `role`: `USER` or `ADMIN`.
- `createdAt`: creation timestamp.

### Event

- `id`: UUID primary key.
- `eventCode`: unique business identifier.
- `name`, `venue`, `category`, `description`.
- `startsAt`: event start timestamp.
- `pricePaise`: integer price per ticket.
- `availableSeats`: current sellable inventory.
- `totalSeats`: total configured inventory; must be at least available inventory.
- `createdAt`, `updatedAt`.

### Booking

- `id`: UUID primary key.
- `userId`, `eventId`: foreign keys.
- `tickets`: positive integer quantity.
- `unitPricePaise`, `totalPaise`: immutable price snapshot.
- `status`: `CONFIRMED` or `CANCELLED`.
- `idempotencyKey`: unique booking request key.
- `cancellationIdempotencyKey`: unique nullable cancellation request key.
- `createdAt`, `cancelledAt`.

### AuditLog

An extensible audit record with actor, action, resource type/id, JSON metadata, and timestamp. Current application routes do not yet write audit records; this table is provisioned for that follow-up.

## Relationships and constraints

- One User can own many Bookings.
- One Event can have many Bookings.
- Deleting a User or Event referenced by a Booking is restricted.
- User email, event code, booking idempotency key, and non-null cancellation idempotency key are unique.
- Database checks prevent negative inventory, negative prices, invalid ticket quantities, and inconsistent total/available seats.

See `backend/prisma/schema.prisma` and `backend/prisma/migrations/20261212000000_init/migration.sql` as the executable schema source of truth.

## Inventory consistency

A booking is created in one database transaction. The application uses a conditional inventory update (`availableSeats >= requestedTickets`) and requires exactly one affected row before inserting the booking. If insertion fails, the transaction rolls back the inventory decrement. Cancellation uses a conditional `CONFIRMED -> CANCELLED` state transition and restores inventory in the same transaction. This makes the database transaction, not a frontend check or cache, authoritative.

## Indexes

Indexes support event start ordering, category/start filtering, name lookup, user booking history, event booking status, and audit resource lookup. Search currently uses PostgreSQL case-insensitive contains filters; a dedicated full-text/search index is a future scale optimization.
