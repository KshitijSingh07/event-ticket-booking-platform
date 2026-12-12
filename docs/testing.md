# Testing strategy and current verification

## Test-first workflow and evidence

For every newly added defect fix or feature, preserve RED -> GREEN -> REFACTOR in separate, truthful commits. The repository history contains an import snapshot plus a test-first commit for concurrent duplicate idempotency retries, followed by its implementation. The tests could not be executed in this preparation environment because npm registry DNS resolution failed (`EAI_AGAIN`); therefore the commit sequence is test-first, but a verified RED/GREEN run is still outstanding. The pre-existing baseline functionality was not historically developed under this new Git history, and must not be represented as if its original TDD history were reconstructed.

## Automated suites

### Backend unit tests

- `backend/src/bookings/booking-domain.spec.ts`: integer ticket count, 1–10 booking limit, invalid quantities, inventory boundary, paise arithmetic, invalid price and safe-integer overflow.
- `backend/src/payments/payment-provider.spec.ts`: deterministic mock success/failure/pending, idempotent replay, changed-request rejection and webhook signature verification.

### Common utility unit tests

- `backend/src/common/errors.spec.ts`: `HttpError`, validation errors, Prisma `P2002`/`P2025`/`P2003`, unknown errors and null error handling.
- `backend/src/common/auth.spec.ts`: JWT creation, configured/default expiry, invalid secret configuration, missing/non-Bearer/invalid/expired tokens, and admin authorization.
- These two common utility suites were added in the latest project update. They have **not yet been executed** in the user's Docker environment; run `npm run test:unit` after rebuilding the backend image.

### PostgreSQL API integration tests

All `backend/test/*.integration.spec.ts` tests run only with `RUN_DB_INTEGRATION=true` and a disposable PostgreSQL database:

- Authentication: registration, bcrypt password hash, JWT usability, duplicate email, valid/invalid login and malformed payloads.
- Events: admin authorization, unique event code on create/update, list, name/venue/category/date/price search, update, delete, add seats and invalid ranges.
- Booking: invalid quantities (zero, negative, decimal, above per-booking maximum), insufficient inventory, unauthenticated access, price snapshot, idempotent replay and concurrent same-key retries.
- Cancellation: owner-only, idempotent replay, double-cancel prevention, concurrent cancellation and rejection after event start.
- Inventory concurrency: 100 simultaneous attempts for the final seat, 1,000 attempts against 37 seats and rollback after a booking insert failure.

### Frontend browser tests

`frontend/e2e/app.spec.ts` uses Playwright Chromium to exercise:
- User registration, seeded event discovery, booking, My Bookings and cancellation.
- Admin login, event creation, update, seat addition and deletion.

### REST smoke test

`scripts/smoke-test.ps1` performs a live API readiness, admin login, user registration, event creation, booking, price snapshot, booking-history and cancellation/inventory-restoration flow. It uses a dedicated `SMOKE-` event code and `smoke-` user email prefix.

### Load tests

- `performance/k6/browse.js`: browse, search and event-detail read workload.
- `performance/k6/booking.js`: ramping booking workload against a dedicated event and token. Use a disposable event with sufficient inventory; every iteration uses a distinct idempotency key. It is not a 20M-DAU validation.

## Commands (Windows PowerShell)

Run backend unit tests, PostgreSQL integration tests, builds and the REST smoke test:

```powershell
./scripts/test-all.ps1
```

Run browser E2E tests:

```powershell
./scripts/run-e2e.ps1
```

Run suites individually inside the running backend container:

```powershell
docker compose exec backend npm run test:unit
docker compose exec backend npm run test:integration
docker compose exec backend npm run test:coverage:all
docker compose exec backend npm run typecheck
docker compose exec backend npm run build
```

Frontend production build and browser suite:

```powershell
cd frontend
npm run build
npm run test:e2e
```

## Run k6

Browse test:

```powershell
k6 run performance/k6/browse.js
```

Booking test (first create a dedicated test event with inventory, then set its ID and a user JWT):

```powershell
$env:EVENT_ID = '<dedicated-test-event-id>'
$env:ACCESS_TOKEN = '<test-user-access-token>'
k6 run performance/k6/booking.js
Remove-Item Env:EVENT_ID, Env:ACCESS_TOKEN
```

Never commit or paste a real JWT. Use a disposable test account and reset the test event inventory between runs.

## Execution status

The user supplied Windows Docker terminal output dated 2026-12-12 confirming the backend baseline:

- Integration: 4 suites, 27 tests passed.
- Unit: 2 suites, 19 tests passed.
- TypeScript typecheck: passed.
- Backend production build: passed.
- Combined coverage run: 6 suites, 46 tests passed.
- Baseline coverage: 85.71% statements, 82.11% branches, 96.29% functions, 95.74% lines.

Two additional common utility unit test files (`src/common/errors.spec.ts` and `src/common/auth.spec.ts`) have been added in the latest archive update. They have not yet been run on the user's Docker environment. Rebuild the backend image and rerun unit tests and coverage before recording them as passed.

Frontend build, Playwright E2E, REST smoke and k6 load tests have not yet been evidenced by terminal output. See `reports/test-report.md` for the current verified/pending split.

The archive audit environment itself has no Docker CLI and cannot resolve the npm registry, so it cannot independently rerun Docker/Jest/Playwright/k6. A TypeScript syntax-only transpilation check of 26 `.ts`/`.tsx` files in the archive completed with zero syntax diagnostics; this is not a semantic typecheck or test run.

Do not claim 80% coverage or measured capacity without reports. Never report newly added tests as passing until their actual test output is captured.
