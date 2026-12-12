# Encore — Event Ticket Booking Platform

Encore is a full-stack event discovery and general-admission ticket booking application built for the Incubyte TDD assessment. It uses a React/TypeScript SPA, Express/TypeScript REST API, PostgreSQL, Prisma, JWT authentication, and Docker Compose.

## Features

- User registration and login with bcrypt password hashing and JWT access tokens.
- Event discovery, text/category/date/price search, dedicated event detail pages, and ticket quantity selection.
- Admin-only event creation, update, deletion (when no booking history exists), and seat additions.
- Authenticated booking history and owner-only cancellation before the event starts.
- Atomic inventory decrement and cancellation restoration in PostgreSQL transactions.
- Booking and cancellation idempotency keys.
- Integer-paise price snapshots and database constraints.
- Responsive React SPA and Nginx history-route fallback for direct navigation to `/login`, `/register`, `/bookings`, and `/admin`.

## Technology

- Frontend: React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide.
- Backend: Node.js, Express, TypeScript, Zod, JWT, bcryptjs.
- Database: PostgreSQL 16, Prisma ORM and SQL migrations.
- Local infrastructure: Docker Compose, Nginx.
- Tests: Jest, ts-jest, Supertest; isolated mock-payment tests and optional PostgreSQL integration/concurrency tests.

## Architecture

The current implementation is a modular monolith: a stateless Express API serves the SPA and persists authoritative event inventory and bookings in PostgreSQL. PostgreSQL transactions and conditional updates protect inventory. A deterministic local mock payment-provider adapter exists for isolated unit testing, but it is not connected to booking endpoints or persistent payment state. Redis, Kafka, read replicas, waiting room, real payment integration, and multi-region deployment are target-architecture options documented in `docs/HLD.md`; they are not running services.

## Requirements

- Node.js 20+ and npm (for local development outside Docker).
- Docker Desktop with Docker Compose (recommended path).
- A free local TCP port for 5173, 4000, and 5432.

## Configure and run with Docker

1. From the repository root, create the environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Edit `.env`. Set `JWT_ACCESS_SECRET` to a unique random value of at least 32 characters and set a strong, non-default `ADMIN_PASSWORD`. The example database URL uses the Compose service hostname `postgres`.
3. Build and start the services:

   ```powershell
   docker compose up --build -d
   ```

4. Seed the local admin account and sample events:

   ```powershell
   docker compose exec backend npm run seed
   ```

5. Open:
   - Frontend: http://localhost:5173
   - API liveness: http://localhost:4000/api/health
   - API readiness (includes PostgreSQL): http://localhost:4000/api/ready
   - Interactive API documentation: http://localhost:4000/api/docs
   - OpenAPI JSON: http://localhost:4000/api/openapi.json

The seed command creates `admin@example.com` using the `ADMIN_PASSWORD` from `.env` and two sample events. Change the example credentials before use; never deploy with the sample values.

To inspect logs:

```powershell
docker compose logs -f backend
docker compose logs -f frontend
```

To stop containers without deleting database data:

```powershell
docker compose down
```

Do not use `docker compose down -v` unless you intentionally want to delete the PostgreSQL volume and all local data.

## Run without Docker (development)

Start PostgreSQL separately, then use a local database URL with `localhost` rather than the Compose hostname:

```powershell
$env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ticket_booking?schema=public"
$env:JWT_ACCESS_SECRET = "replace-with-your-own-random-secret-of-at-least-32-characters"
cd backend
npm install
npx prisma generate
npx prisma migrate dev
npm run seed
npm run dev
```

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. If using a non-default API address, set `VITE_API_URL` before building the frontend.

## REST API

Base URL: `http://localhost:4000/api`. Protected endpoints require `Authorization: Bearer <access-token>`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register and receive a JWT |
| POST | `/auth/login` | Public | Login and receive a JWT |
| GET | `/events` | Public | List upcoming events |
| GET | `/events/search` | Public | Search by text, category, date range, price range |
| GET | `/events/:id` | Public | Event details |
| POST | `/events` | Admin | Create event |
| PUT | `/events/:id` | Admin | Update event |
| DELETE | `/events/:id` | Admin | Delete event with no booking history |
| POST | `/events/:id/add-seats` | Admin | Add inventory |
| POST | `/events/:id/book` | User | Book tickets; requires `Idempotency-Key` |
| GET | `/bookings/me` | User | Current user's booking history |
| POST | `/bookings/:id/cancel` | Owner | Cancel before event start; requires `Idempotency-Key` |

See `docs/api-contract.md` for request and response details.

## Database and concurrency

See `docs/database-design.md` and `docs/HLD.md`. PostgreSQL is the source of truth. Booking decrements inventory only if sufficient seats remain, in the same transaction that creates the booking. Cancellation conditionally changes a confirmed booking to cancelled and restores the same quantity in the same transaction. Unique idempotency keys protect retries. Prices are snapshotted in integer paise.

## Tests and reports

Run the complete local validation workflow from the repository root on Windows PowerShell:

```powershell
./scripts/test-all.ps1
```

This builds the Docker stack, runs backend typecheck/build, unit coverage, PostgreSQL API/concurrency integration tests, a REST smoke test and Playwright browser E2E tests. Run browser tests separately with `./scripts/run-e2e.ps1`. Individual backend commands are `npm run test:unit`, `npm run test:integration`, and `npm run test:coverage:all` from `backend/`. See `docs/testing.md` and `reports/test-report.md` for suite inventory and honest execution status.

PostgreSQL integration tests are gated. From the repository root, with the backend container running:

```powershell
docker compose exec backend npm run test:integration
```

Run the frontend build from `frontend` with `npm run build`. The user's Windows Docker terminal output verified the backend baseline: 27 PostgreSQL integration tests and 19 unit tests passed (46 total), backend typecheck and production build passed, and the baseline coverage report measured 85.71% statements, 82.11% branches, 96.29% functions and 95.74% lines. Two additional common utility unit-test files have since been added to this archive and still need to be run. Frontend build, Playwright E2E, smoke and k6 execution remain unverified. See `reports/test-report.md` for the exact distinction.

## Documentation

- `docs/HLD.md` — architecture and HLD overview.
- `docs/hld-principles.md` — detailed nine-principle decision/trade-off register.
- `docs/capacity-estimation.md` — explicit 20M-DAU and 3× throughput calculations.
- `docs/hld-principles.md` — nine HLD principles and trade-offs.
- `docs/security.md`, `docs/deployment.md`, `docs/observability.md` — security, operations and target deployment.
- `docs/database-design.md` — entities, relationships, constraints and inventory invariants.
- `docs/api-contract.md` — REST endpoint contract.
- `http://localhost:4000/api/docs` — interactive Swagger UI; `/api/openapi.json` returns the OpenAPI document.
- `docs/diagrams.md` — architecture and workflow diagrams.
- `docs/adr/` — architecture decision records.
- `docs/acceptance-matrix.md` — assessment requirement status.
- `docs/testing.md` and `reports/test-report.md` — test plan and execution status.
- `docs/git-workflow.md` — honest Git/TDD history instructions.
- `performance/k6/browse.js` and `performance/k6/booking.js` — browse and controlled booking load scenarios; neither has been executed in this preparation environment.
- `frontend/e2e/` — Playwright user and admin browser flows.
- `scripts/` — full test runner, REST smoke test and Playwright runner.

## My AI Usage

ChatGPT was used during this assessment workflow to review the supplied assessment and project source, identify gaps, propose and edit application code, add tests, and improve technical documentation. The developer remains responsible for reviewing, understanding, running, and validating all changes before submission. Do not claim that generated tests passed unless they were executed successfully.

The assessment requires complete, unedited AI conversation exports for every assessment-related session under `prompts/`. The supplied project archive did not contain those exports; `prompts/` currently remains a placeholder. Add the original exports from the actual tools before submission. Do not use a generated summary or this README as a substitute. Add AI co-author trailers only with the actual tool identity and valid attribution address required by the assessment; no identity or email has been fabricated here.

## Known limitations / submission blockers

- Dependency installation and automated execution could not be completed in the current delivery environment because npm registry DNS resolution failed (`EAI_AGAIN`); Docker is unavailable here. See `reports/test-report.md`. The supplied archive had no npm lockfiles; generate and commit `package-lock.json` in both app folders after successful installs for reproducible CI builds.
- Backend authentication, events, booking and PostgreSQL concurrency integration tests have a user-provided passing baseline (27/27). Playwright browser tests remain to be executed against the seeded local app.
- The uploaded ZIP does not contain `.git/`, so the local commit history, first-commit date and AI co-author trailers must be verified from the original working copy. See `docs/git-workflow.md`.
- `prompts/` needs the original, complete, unedited AI session exports.
- Capture real application screenshots after running the app and add them under `screenshots/`.
- The local mock payment provider is an isolated adapter with deterministic outcomes and webhook signature tests; it is not connected to a payment endpoint or booking lifecycle and does not persist payment state.
- Refresh-token rotation, payment persistence/webhooks/reconciliation, temporary holds and expiry worker, outbox publisher, Redis/Kafka, and Prometheus/Grafana are not implemented.
- No real payment provider, payment webhook workflow, temporary reservation/hold expiry, assigned seating, waiting room, Redis, Kafka, read replicas, production observability, deployment, or 20M-DAU load validation is implemented.
- HLD capacity figures are planning estimates, not measured throughput or production guarantees.
