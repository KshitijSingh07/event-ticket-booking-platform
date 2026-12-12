# Test report — Event Ticket Booking System

**Last verified baseline: 2026-12-12 (user-provided Windows Docker terminal output).**

This report distinguishes tests the user actually ran from tests added in this archive update but not yet executed.

## Verified on the user's development machine

| Check | Command | Result |
|---|---|---|
| Backend integration tests | `docker compose exec backend npm run test:integration` | **4 suites passed; 27 tests passed** |
| Backend unit tests (baseline) | `docker compose exec backend npm run test:unit` | **2 suites passed; 19 tests passed** |
| TypeScript typecheck | `docker compose exec backend npm run typecheck` | **Passed; no diagnostics** |
| Backend production build | `docker compose exec backend npm run build` | **Passed** |
| Combined coverage run (baseline) | `docker compose exec backend npm run test:coverage:all` | **6 suites passed; 46 tests passed** |

### Recorded baseline coverage

| Metric | Coverage |
|---|---:|
| Statements | 85.71% |
| Branches | 82.11% |
| Functions | 96.29% |
| Lines | 95.74% |

The baseline coverage report identified the largest remaining gaps in `src/common/errors.ts`, `src/events/routes.ts`, `src/common/auth.ts`, and `src/bookings/routes.ts`.

The 46-test baseline consists of 27 integration tests and 19 unit tests. It does not include the two additional common utility test files added in this archive update.

## Added in this archive update — execution pending

| Test file | Intended coverage | Current result |
|---|---|---|
| `backend/src/common/errors.spec.ts` | HttpError, validation, Prisma known/unknown codes, null and unknown errors | **Not yet run** |
| `backend/src/common/auth.spec.ts` | JWT signing/expiry, secret validation, bearer parsing, invalid/expired tokens, admin authorization | **Not yet run** |

Rebuild the backend container before running these new tests because the Compose service copies source into the image and does not bind-mount the local source tree:

```powershell
docker compose build backend
docker compose up -d --force-recreate backend
docker compose exec backend npm run test:unit
docker compose exec backend npm run test:coverage:all
```

Do not report the new tests as passing until the commands complete successfully.

## Frontend and end-to-end verification still pending

The repository contains a React/Vite SPA and Playwright browser tests in `frontend/e2e/app.spec.ts`. The following have not been evidenced by terminal output in the current conversation:

- `cd frontend; npm run build`
- `cd frontend; npx playwright install chromium`
- `cd frontend; npm run test:e2e`
- `./scripts/smoke-test.ps1`
- `./scripts/test-all.ps1`

The browser tests cover a user registration/discovery/booking/cancellation flow and an admin create/update/add-seats/delete flow. They are test definitions, not proof of execution.

## Load testing

k6 scripts are present under `performance/k6/` for browse/search/detail and controlled booking traffic. No k6 run output or measured RPS, p50/p95/p99 latency, error rate, CPU, memory, or database-connection report has been supplied. The scripts are not evidence of measured capacity and do not validate the 20M-DAU target.

## Remaining verification and submission work

- Run the new common unit tests and refresh coverage.
- Run frontend production build and Playwright browser E2E tests.
- Run the REST smoke test against the local stack.
- Run k6 against dedicated disposable test data and record actual metrics.
- Capture real screenshots in `screenshots/`.
- Add complete, original, unedited AI chat exports from every assessment session to `prompts/`.
- Verify the fresh Git repository, first-commit date, TDD commit evidence, and required AI co-author trailers.
- Generate and verify a Git bundle or publish the repository.

Never fabricate test output, screenshots, Git history, AI conversation exports, or performance measurements. Do not run destructive database volume deletion against the user's working database.
