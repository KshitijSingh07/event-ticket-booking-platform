# Event Ticket Booking - Assignment Audit

- Generated: 2026-12-12 22:15:03
- Project: `C:\Users\Kshitij Singh\OneDrive\Desktop\event-ticket-booking v3\event-ticket-booking-final`
- Checks passed: **42**
- Action required: **5**

> This is an automated presence/keyword audit, not proof of correctness. Review each implementation and the assessment PDF manually before submission.

## Submission files

| Status | Check | Detail |
|---|---|---|
| PASS | README.md | File exists |
| PASS | docs/HLD.md | File exists |
| PASS | docs/database-design.md | File exists |
| PASS | docs/api-contract.md | File exists |
| PASS | docs/testing.md | File exists |
| PASS | docs/acceptance-matrix.md | File exists |
| PASS | docs/capacity-estimation.md | File exists |
| PASS | reports/test-report.md | File exists |
| PASS | .github/workflows/ci.yml | File exists |
| PASS | docker-compose.yml | File exists |
| PASS | backend/prisma/schema.prisma | File exists |
| PASS | backend/src/app.ts | File exists |
| PASS | backend/src/openapi.ts | File exists |
| PASS | frontend/package.json | File exists |
| PASS | backend/package.json | File exists |
| PASS | scripts/test-all.ps1 | File exists |
| PASS | scripts/run-e2e.ps1 | File exists |

## Architecture documentation

| Status | Check | Detail |
|---|---|---|
| PASS | docs/security.md | File exists |
| PASS | docs/observability.md | File exists |
| PASS | docs/deployment.md | File exists |
| PASS | docs/hld-principles.md | File exists |
| PASS | docs/git-workflow.md | File exists |

## AI-use evidence

| Status | Check | Detail |
|---|---|---|
| ACTION REQUIRED | prompts contains actual evidence | Only placeholders or directory missing; add original evidence |

## UI evidence

| Status | Check | Detail |
|---|---|---|
| ACTION REQUIRED | screenshots contains actual evidence | Only placeholders or directory missing; add original evidence |

## README

| Status | Check | Detail |
|---|---|---|
| PASS | My AI Usage section | Section/keyword found |
| ACTION REQUIRED | Setup instructions | Add this section to README.md |
| PASS | Testing instructions | Section/keyword found |
| PASS | Architecture overview | Section/keyword found |
| ACTION REQUIRED | Assumptions/scope | Add this section to README.md |

## Package scripts

| Status | Check | Detail |
|---|---|---|
| PASS | backend/package.json build script | tsc -p tsconfig.json |
| PASS | backend/package.json test script | Test command(s) found |
| PASS | frontend/package.json build script | tsc -b && vite build |
| PASS | frontend/package.json test script | Test command(s) found |

## Implementation spot-check

| Status | Check | Detail |
|---|---|---|
| PASS | JWT/authentication implementation | Matching implementation symbols found; manual review still required |
| PASS | Booking ownership/cancellation logic | Matching implementation symbols found; manual review still required |
| PASS | Inventory/concurrency safeguards | Matching implementation symbols found; manual review still required |
| PASS | Payment provider/idempotency implementation | Matching implementation symbols found; manual review still required |
| PASS | Event search/filter implementation | Matching implementation symbols found; manual review still required |

## Database schema

| Status | Check | Detail |
|---|---|---|
| PASS | User model | Model declaration found |
| PASS | Event model | Model declaration found |
| PASS | Booking model | Model declaration found |

## Git

| Status | Check | Detail |
|---|---|---|
| ACTION REQUIRED | Git repository | Initialize or clone the submission repository |

## Executed verification

| Status | Check | Detail |
|---|---|---|
| PASS | Backend build | Exit code: 0<br>> ticket-booking-api@1.0.0 build<br>> tsc -p tsconfig.json |
| PASS | Backend typecheck | Exit code: 0<br>> ticket-booking-api@1.0.0 typecheck<br>> tsc --noEmit |
| PASS | Backend full coverage suite | Exit code: 0<br>> ticket-booking-api@1.0.0 test:coverage:all<br>> node scripts/run-integration-tests.cjs --coverage<br><br>docker.exe : PASS test/booking-api.integration.spec.ts<br>At C:\Users\Kshitij Singh\OneDrive\Desktop\event-ticket-booking <br>v3\event-ticket-booking-final\assignment-audit.ps1:56 char:19<br>+         $output = & $Command @Arguments 2>&1<br>+                   ~~~~~~~~~~~~~~~~~~~~~~~~~~<br>    + CategoryInfo          : NotSpecified: (PASS test/booki...gration.spe <br>   c.ts:String) [], RemoteException<br>    + FullyQualifiedErrorId : NativeCommandError<br> <br>PASS test/auth-api.integration.spec.ts<br>PASS test/booking-concurrency.integration.spec.ts<br>PASS test/events-api.integration.spec.ts<br>PASS src/payments/payment-provider.spec.ts<br>PASS src/common/auth.spec.ts<br>PASS src/common/errors.spec.ts<br>PASS src/bookings/booking-domain.spec.ts<br>----------------------\|---------\|----------\|---------\|---------\|-------------------<br>File                  \| % Stmts \| % Branch \| % Funcs \| % Lines \| Uncovered Line #s <br>----------------------\|---------\|----------\|---------\|---------\|-------------------<br>All files             \|    93.4 \|    91.39 \|     100 \|   97.87 \|                   <br> src                  \|     100 \|      100 \|     100 \|     100 \|                   <br>  openapi.ts          \|     100 \|      100 \|     100 \|     100 \|                   <br> src/auth             \|     100 \|      100 \|     100 \|     100 \|                   <br>  routes.ts           \|     100 \|      100 \|     100 \|     100 \|                   <br> src/bookings         \|   88.34 \|    84.44 \|     100 \|   96.61 \|                   <br>  booking-domain.ts   \|     100 \|      100 \|     100 \|     100 \|                   <br>  routes.ts           \|   86.51 \|    81.08 \|     100 \|   95.83 \| 31,50             <br> src/common           \|     100 \|      100 \|     100 \|     100 \|                   <br>  auth.ts             \|     100 \|      100 \|     100 \|     100 \|                   <br>  errors.ts           \|     100 \|      100 \|     100 \|     100 \|                   <br>  prisma.ts           \|     100 \|      100 \|     100 \|     100 \|                   <br> src/events           \|   93.82 \|    90.47 \|     100 \|     100 \|                   <br>  routes.ts           \|   93.82 \|    90.47 \|     100 \|     100 \| 11,15-16          <br> src/payments         \|   95.83 \|      100 \|     100 \|   95.83 \|                   <br>  payment-provider.ts \|   95.83 \|      100 \|     100 \|   95.83 \| 66                <br>----------------------\|---------\|----------\|---------\|---------\|-------------------<br><br>Test Suites: 8 passed, 8 total<br>Tests:       81 passed, 81 total<br>Snapshots:   0 total<br>Time:        8.365 s<br>Ran all test suites. |
| PASS | Frontend production build | Exit code: 0<br>> ticket-booking-web@1.0.0 build<br>> tsc -b && vite build<br><br>[36mvite v6.4.6 [32mbuilding for production...[36m[39m<br>transforming...<br>node.exe : <br>At C:\nvm4w\nodejs\npm.ps1:29 char:3<br>+   & $NODE_EXE $NPM_CLI_JS $args<br>+   ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~<br>    + CategoryInfo          : NotSpecified: (:String) [], RemoteException<br>    + FullyQualifiedErrorId : NativeCommandError<br> <br>[1m[33mwarn[39m[22m - No utility classes were detected in your source <br>files. If this is unexpected, double-check the `content` option in your <br>Tailwind CSS configuration.<br>[1m[33mwarn[39m[22m - <br>https://tailwindcss.com/docs/content-configuration<br>[32mΓ£ô[39m 1641 modules transformed.<br>rendering chunks...<br>computing gzip size...<br>[2mdist/[22m[32mindex.html                 [39m[1m[2m  0.42 kB[22m[1m[22m[2m Γöé gzip:  0.30 kB[22m<br>[2mdist/[22m[35massets/index-DI8Fs_UX.css  [39m[1m[2m 16.93 kB[22m[1m[22m[2m Γöé gzip:  4.77 kB[22m<br>[2mdist/[22m[36massets/index-D-g98cLY.js   [39m[1m[2m251.06 kB[22m[1m[22m[2m Γöé gzip: 83.08 kB[22m<br>[32mΓ£ô built in 6.03s[39m |
| PASS | Playwright E2E | Exit code: 0<br>> ticket-booking-web@1.0.0 test:e2e<br>> playwright test<br><br><br>Running 2 tests using 1 worker<br><br>  ok 1 [chromium] ΓÇ║ e2e\app.spec.ts:5:1 ΓÇ║ user can register, discover a seeded event, book tickets and cancel the booking (5.1s)<br>  ok 2 [chromium] ΓÇ║ e2e\app.spec.ts:28:1 ΓÇ║ admin can create, update, add seats to and delete an event (2.0s)<br><br>  2 passed (8.6s)<br><br>To open last HTML report run:<br>[36m[39m<br>[36m  npx playwright show-report[39m<br>[36m[39m |

## Final manual sign-off

- [ ] Compare every requirement in the assessment PDF against the acceptance matrix.
- [ ] Confirm no secrets, tokens, passwords, personal data, or local machine paths are committed.
- [ ] Confirm original AI conversation exports are placed in `prompts/`; do not replace them with summaries.
- [ ] Capture genuine application screenshots and place them in `screenshots/`.
- [ ] Verify README My AI Usage accurately describes tools, assistance, and personal reflection.
- [ ] Review all AI-assisted commits and add the required co-author trailer where applicable.
- [ ] Run the full test suite from a clean checkout and retain the final test report.
- [ ] Verify repository visibility/submission URL and any required deployment instructions.

Automated checks do not verify business correctness, security, scalability, accessibility, or actual concurrency behavior. Those require code review and the relevant integration/load tests.
