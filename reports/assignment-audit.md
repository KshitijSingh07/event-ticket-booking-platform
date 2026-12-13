# Event Ticket Booking - Assignment Audit

- Generated: 2026-12-13 10:44:56
- Project: `C:\Users\Kshitij Singh\OneDrive\Desktop\event-ticket-booking v3\event-ticket-booking-final`
- Checks passed: **44**
- Action required: **1**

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
| PASS | prompts contains actual evidence | 3 file(s) found |

## UI evidence

| Status | Check | Detail |
|---|---|---|
| PASS | screenshots contains actual evidence | 5 file(s) found |

## README

| Status | Check | Detail |
|---|---|---|
| PASS | My AI Usage section | Section/keyword found |
| PASS | Setup instructions | Section/keyword found |
| PASS | Testing instructions | Section/keyword found |
| PASS | Architecture overview | Section/keyword found |
| PASS | Assumptions/scope | Section/keyword found |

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
| PASS | Git repository | Branch: main |
| PASS | Commit history | 8 commit(s) found |
| PASS | AI co-author trailer in recent commits | Assessment asks for an AI co-author trailer on AI-assisted commits; inspect every relevant commit |
| ACTION REQUIRED | Working tree review | Uncommitted changes exist:<br>M reports/assignment-audit.md |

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
