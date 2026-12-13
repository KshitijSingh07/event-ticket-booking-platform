# Encore — Event Ticket Booking Platform

A full-stack event discovery and general-admission ticket booking application built for the Incubyte TDD assessment. The application uses a React/TypeScript single-page frontend, an Express/TypeScript REST API, PostgreSQL, Prisma, JWT authentication and Docker Compose.

**Repository:** https://github.com/KshitijSingh07/event-ticket-booking-platform

## Features

- User registration and login with bcrypt password hashing and JWT access tokens.
- Upcoming event discovery, search and filtering by text, category, date range and price range.
- Event detail pages and ticket quantity selection.
- Admin-only event creation, updates, deletion (subject to booking-history constraints) and seat additions.
- Authenticated booking history and owner-only cancellation before the event starts.
- Transactional inventory decrement and cancellation restoration in PostgreSQL.
- Idempotency keys for booking and cancellation retries.
- Integer-paise price snapshots and database constraints.
- Responsive React SPA with Nginx history-route fallback.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide |
| Backend | Node.js, Express, TypeScript, Zod, JWT, bcryptjs |
| Database | PostgreSQL 16, Prisma ORM, SQL migrations |
| Infrastructure | Docker Compose, Nginx |
| Testing | Jest, ts-jest, Supertest, Playwright |

## Architecture

The implemented application is a **modular monolith**. A stateless Express API serves the frontend and uses PostgreSQL as the authoritative store for events, inventory and bookings.

Booking uses a conditional inventory update and creates the booking in the same database transaction. Cancellation conditionally changes a confirmed booking to cancelled and restores the ticket quantity in the same transaction. These operations protect inventory from overselling and prevent duplicate cancellation effects.

A deterministic mock payment-provider adapter exists for isolated unit tests. It is **not connected to the booking endpoints and does not persist payment state**.

The HLD also discusses possible scale-out components such as Redis, Kafka, read replicas, a waiting room and multi-region deployment. These are design proposals, not deployed or implemented services.

## Setup instructions

## Prerequisites

- Git
- Docker Desktop with Docker Compose (recommended)
- Node.js 20+ and npm (for local development without Docker)
- Available local ports: 5173 (frontend), 4000 (API) and 5432 (PostgreSQL)

## Quick start with Docker Compose

Run these commands from the repository root in PowerShell.

1. Create your local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Open `.env` and set a unique `JWT_ACCESS_SECRET` (at least 32 characters) and a strong, non-default `ADMIN_PASSWORD`. Keep `.env` private; it is ignored by Git. Do not commit credentials.

3. Build and start the application:

   ```powershell
   docker compose up --build -d
   ```

4. Apply migrations if your environment has not already applied them, then seed the admin account and sample events:

   ```powershell
   docker compose exec backend npx prisma migrate deploy
   docker compose exec backend npm run seed
   ```

5. Open the application and API documentation:

   - Frontend: http://localhost:5173
   - API liveness: http://localhost:4000/api/health
   - API readiness (including PostgreSQL): http://localhost:4000/api/ready
   - Swagger UI: http://localhost:4000/api/docs
   - OpenAPI JSON: http://localhost:4000/api/openapi.json

The seed command creates the local admin account `admin@example.com` using the `ADMIN_PASSWORD` configured in `.env`, along with sample events. Use only locally configured credentials; never deploy with example values.

Useful Docker commands:

```powershell
docker compose ps
docker compose logs -f backend
docker compose logs -f frontend
docker compose down
```

`docker compose down` stops and removes containers but preserves the named PostgreSQL volume. Do not use `docker compose down -v` unless you intentionally want to delete the local database volume and its data.

## Local development without Docker

Start a PostgreSQL 16 instance separately. Configure the backend environment with a local database URL (use `localhost`, not the Compose hostname `postgres`), a strong JWT secret and the other values listed in `.env.example`.

Example PowerShell session:

```powershell
$env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ticket_booking?schema=public"
$env:JWT_ACCESS_SECRET = "replace-with-a-random-secret-of-at-least-32-characters"

cd backend
npm install
npx prisma generate
npx prisma migrate dev
npm run seed
npm run dev
```

In a second terminal, configure `VITE_API_URL` if the API is not at its default address, then run:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## REST API overview

Base URL: `http://localhost:4000/api`. Protected routes require `Authorization: Bearer <access-token>`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a user |
| POST | `/auth/login` | Public | Authenticate and receive a JWT |
| GET | `/events` | Public | List upcoming events |
| GET | `/events/search` | Public | Search/filter events |
| GET | `/events/:id` | Public | View event details |
| POST | `/events` | Admin | Create an event |
| PUT | `/events/:id` | Admin | Update an event |
| DELETE | `/events/:id` | Admin | Delete an eligible event |
| POST | `/events/:id/add-seats` | Admin | Add event inventory |
| POST | `/events/:id/book` | Authenticated user | Book tickets; requires `Idempotency-Key` |
| GET | `/bookings/me` | Authenticated user | View own booking history |
| POST | `/bookings/:id/cancel` | Booking owner | Cancel before event start; requires `Idempotency-Key` |

See [docs/api-contract.md](docs/api-contract.md) for request/response details and [Swagger UI](http://localhost:4000/api/docs) for the interactive API specification.

## Business rules and assumptions

The implementation and API contract use these rules and assumptions:

- Event codes are unique.
- Only upcoming events are bookable; past events cannot be booked.
- Ticket quantity must be an integer of at least one and cannot exceed available inventory.
- A booking records the user, event, quantity, booking time, status and a total-price snapshot. Prices are represented in integer paise to avoid floating-point currency arithmetic.
- Inventory decrement and booking creation occur atomically in PostgreSQL.
- Only the booking owner may cancel, and cancellation is allowed only before the event starts.
- Cancellation is a one-time state transition and restores the booked quantity atomically.
- Admin-only event management is enforced by authenticated role checks.
- The product currently models general-admission ticket counts, not individually assigned seats.
- The local seed data and admin account are for development/testing only.

The authoritative schema, constraints, state transitions and design details are in [docs/database-design.md](docs/database-design.md), [docs/api-contract.md](docs/api-contract.md) and [docs/acceptance-matrix.md](docs/acceptance-matrix.md).

## Testing and verification

Run the repository test workflow from the root on Windows PowerShell:

```powershell
./scripts/test-all.ps1
```

Useful individual checks:

```powershell
# Backend (from backend/)
npm run typecheck
npm run build
npm run test:unit
npm run test:integration
npm run test:coverage:all

# Frontend (from frontend/)
npm run build
npm run test:e2e
```

PostgreSQL integration tests require the database/backend environment to be running. Playwright E2E tests require the application to be available at the configured base URL. See [docs/testing.md](docs/testing.md), [reports/test-report.md](reports/test-report.md) and [reports/assignment-audit.md](reports/assignment-audit.md).

### Latest locally reported verification

The project owner ran the following checks locally on 12 December 2026 and shared the terminal output in this project workflow:

- Backend: 8 test suites passed; 81 tests passed.
- Backend coverage: 93.4% statements, 91.39% branches, 100% functions and 97.87% lines.
- Backend TypeScript typecheck: passed.
- Frontend production build: passed.
- Playwright: 2 E2E tests passed (user registration/discovery/booking/cancellation and admin event management).

In addition, the GitHub Actions run for the latest TDD commits completed successfully: backend typecheck/build/coverage tests, frontend production build, and Playwright E2E job all passed. See [the successful workflow run](https://github.com/KshitijSingh07/event-ticket-booking-platform/actions/runs/49071886765). Local results above remain owner-reported; CI success applies to the committed revision tested by that workflow. The Tailwind build emitted a warning that no utility classes were detected; the build nevertheless completed successfully. The automated assignment audit is a presence/keyword check and does not prove business correctness, security or production scalability.

## HLD and further documentation

The HLD includes a planning exercise for 20 million daily active users and 3× peak throughput. These figures are estimates for architectural discussion, **not measured capacity or a production guarantee**.

- [HLD](docs/HLD.md)
- [HLD principles and trade-offs](docs/hld-principles.md)
- [Capacity estimation](docs/capacity-estimation.md)
- [Database design](docs/database-design.md)
- [Security](docs/security.md)
- [Deployment](docs/deployment.md)
- [Observability](docs/observability.md)
- [Architecture diagrams](docs/diagrams.md)
- [Architecture decision records](docs/adr/)
- [Acceptance matrix](docs/acceptance-matrix.md)
- [Testing strategy](docs/testing.md)
- [Test report](reports/test-report.md)

The k6 scenarios in `performance/k6/` are prepared load-test scripts. Do not interpret their presence as evidence that a load test or 20M-DAU test has been executed.

## Application screenshots

The following screenshots were captured from the running application:

- [Login](screenshots/Login.png)
- [Event listing and search](screenshots/Event%20listing%20and%20search.png)
- [Event booking](screenshots/Event%20booking.png)
- [My Bookings](screenshots/My%20Bookings.png)
- [Admin event management](screenshots/Admin%20event%20management.png)

## My AI Usage

ChatGPT was used as an AI assistant during the assessment workflow to help interpret requirements, discuss architecture and implementation choices, draft and revise code, develop tests, troubleshoot build/test issues and improve documentation.

The project owner is responsible for understanding the submitted code, reviewing AI-generated suggestions, executing tests and being able to explain design decisions and trade-offs. AI output is not treated as proof that a feature works; execution results are reported separately above.

The assessment-related AI prompt and conversation materials have been added under `prompts/`. The directory contains `Assignment Ka Approach.pdf`, `Project Test Setup.pdf`, `SHARED_CHAT_LINKS.md` with the original shared ChatGPT conversation references, and a README describing the materials. The project owner has confirmed these materials are the intended prompt evidence for this submission. Review the PDFs and linked conversations directly if further detail is required. Secrets and personal information should be redacted where permitted by the assessment. AI assistance and project-owner responsibility are described above.

## Known limitations and scope boundaries

The following items are not implemented as production capabilities in the current application:

- Real payment-provider integration, persisted payment records, payment webhooks and reconciliation.
- Temporary seat holds with expiry workers and assigned-seat selection.
- Waiting-room/queue infrastructure.
- Redis caching, Kafka/event streaming, read replicas and multi-region deployment.
- A production outbox publisher and background event-processing workers.
- Production metrics/alerting integration such as a deployed Prometheus/Grafana stack.
- A measured load test proving 20M-DAU or 3× peak capacity.
- Production deployment and operational validation.

The HLD describes some of these as possible future architecture components; the running application remains a PostgreSQL-backed modular monolith.

## Submission evidence checklist

- [x] Add assessment-related AI prompt and conversation materials to `prompts/` (PDFs and shared conversation references supplied by the project owner).
- [x] Add genuine screenshots of the running UI to `screenshots/` (login, event listing/search, booking, booking history and admin event management).
- [ ] Review the assessment acceptance matrix against the final implementation.
- [ ] Verify repository secrets and local environment files are not committed.
- [ ] Run the full test workflow from a clean checkout and retain the resulting report.
- [ ] Review the Git commit history and required AI co-author attribution.
