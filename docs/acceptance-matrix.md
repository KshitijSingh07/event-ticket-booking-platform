# Assessment acceptance matrix

Status distinguishes source implementation from runtime verification. “Implemented in source” is not a claim that the acceptance test has passed.

| Requirement | Current status | Evidence / remaining work |
|---|---|---|
| Register and login | Implemented in source; runtime partially observed by user | Express routes, bcrypt, JWT; perform fresh UI login test after rebuilding frontend |
| Persistent database | Runtime previously observed working locally | PostgreSQL container, Prisma migration; repeat after applying delivered changes |
| Event list and search | Runtime previously observed working locally | Seeded event returned by `/api/events/search`; validate date and price filters |
| Admin event create/update/delete/add seats | Implemented in source | Admin middleware; exercise each operation with admin and non-admin tokens |
| Ticket booking and price snapshot | Implemented in source | Conditional decrement and transaction; new API integration tests added but not run here |
| Invalid booking leaves inventory unchanged | Test added | `booking-api.integration.spec.ts`; not run here |
| No overselling under concurrency | Strategy implemented; integration tests added | Conditional PostgreSQL update; 100-way API race test and DB-level race test; not run here |
| Booking idempotency | Implemented in source; replay test added | Unique key + request comparison; test not run here |
| Owner-only cancellation | Implemented in source; test added | Owner check; API test not run here |
| Cancellation restores inventory once | Implemented in source; simultaneous cancellation test added | Conditional state transition + transaction; test not run here |
| Past event booking/cancellation rules | Implemented in source; past-booking test added | Must run integration tests |
| React SPA | Implemented in source | Discover, auth, booking modal, bookings and admin pages |
| Header updates after login/logout | Fix added | Custom auth-change event; rebuild and verify in browser |
| Direct SPA routes in Docker | Fix added | Nginx `try_files` fallback; rebuild and open `/register` directly |
| Responsive styling | Implemented in source | Manual mobile/desktop visual review and screenshots remain |
| Search by name/venue/category/date/price | Implemented in API and UI source | Text, category, date and rupee-denominated price controls; runtime verification pending |
| TDD Red-Green-Refactor Git history | Not complete | Supplied ZIP has an empty Git history. Do not fabricate commits; create genuine test-first commits going forward where feasible and disclose existing history limitation |
| Automated tests | Test suites added; execution blocked | Unit, auth API, events API, booking API, PostgreSQL concurrency and Playwright E2E suites; npm registry/Docker unavailable here |
| Coverage target | Not measured | Run `npm run test:coverage:all`; record actual line/branch coverage. 80% target not verified |
| Dependency lockfiles | Not complete | Original archive has no package lockfiles; generate and commit them after npm install |
| Docker setup | Previously started locally by user | Rebuild delivered changes and re-run Compose smoke test |
| OpenAPI/Swagger UI | Implemented in source | Swagger UI at `/api/docs` and JSON spec at `/api/openapi.json`; runtime not verified here |
| Payment provider abstraction | Partial | Deterministic local mock adapter + unit tests exist; not wired to booking API or persisted payment lifecycle |
| Real payment provider / payment workflow | Not implemented | No real charge, payment persistence, signed webhook endpoint, refund or reconciliation flow |
| Refresh-token rotation | Not implemented | Access JWT only; no refresh token persistence/revocation |
| Transactional outbox / broker | Not implemented | Target architecture only; no publisher or consumers |
| Production observability | Partial | Health/readiness endpoints and centralized errors; no metrics/tracing/structured logs dashboard |
| Database extensions (venues, seat holds, payments, payment events, outbox) | Not implemented | Current schema is general-admission users/events/bookings/audit log; see `docs/database-design.md` |
| Detailed cloud cost estimate | Not complete | Cost model assumptions documented; provider/region-specific monthly ranges still require current pricing and selected tiers |
| Playwright E2E and k6 scenarios | Scripts and tests added; not run | Playwright user/admin flows and k6 browse/booking scenarios exist; no execution report |
| 20M DAU production capacity | Design only | HLD planning estimate; no load/production validation |
| AI usage disclosure | README updated | User must verify narrative and retain original exports |
| Complete AI chat exports in `prompts/` | Not complete | Original unedited exports for every assessment session must be added by the user; they cannot be reconstructed or fabricated |
| AI co-author trailers | Not complete | Add only accurate attribution to real commits; no fake identity/email |
| Screenshots | Not complete | Capture real running app screens under `screenshots/` |
| Deployment | Not deployed | No deployment claim |
