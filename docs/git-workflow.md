# Git and TDD evidence

## What can be verified from this project archive

The uploaded ZIP does **not** contain a `.git/` directory. Therefore, its commit history, first-commit timestamp, branch state, and AI co-author trailers cannot be independently inspected from this archive.

The previous project notes/documentation list the following test/fix commit sequence, but these hashes must be verified against the actual local repository before they are presented as evidence:

1. `9c5f7e4 test(booking): cover concurrent retries with one idempotency key`
2. `a8337a0 test(booking): cover invalid quantities and event-time cancellation`
3. `b778481 fix(booking): replay concurrent idempotent booking requests`
4. `d3f5cd4 test(booking): reject idempotency key payload mismatch`
5. `7d412a8 test(booking): cover idempotent retries at inventory boundary`
6. `f4ecf68 fix(booking): replay concurrent retries after inventory conflict`

Do not claim that the entire imported baseline was historically developed test-first. Preserve truthful evidence only: actual test-first commits, actual RED output, actual GREEN output, and actual refactoring commits. The user has separately supplied terminal output showing the existing backend baseline passing 27 integration tests and 19 unit tests; see `reports/test-report.md`.

## Continue the TDD cycle

```powershell
# 1. Add only the failing test first.
git add backend/test/<test-file>
git commit -m "test(scope): describe expected behaviour"

# 2. Run the focused test and retain the actual RED output.
cd backend
npm test -- --runInBand <test-file>

# 3. Implement the minimum change; run the focused test and full suite.
# 4. Refactor only while tests remain green.
cd ..
git add backend/src
# Add the AI co-author trailer with the verified identity/address required by the assessment.
git commit
```

Do not backdate commits or invent RED/GREEN output. The assessment requires an AI co-author trailer for every AI-assisted commit. The correct co-author identity/address must be obtained from the AI tool or assessment instructions; do not guess an email address.

## Assessment submission

The assessment requires a fresh repository whose first commit is after receiving the assessment, a public Git repository or Git bundle, complete original AI session exports in `prompts/`, screenshots, README, and test report.

The ZIP contains no Git history. Verify the local repository directly:

```powershell
git status --short
git log --reverse --format="%h %ad %s" --date=iso
git log --all --format="%h %an <%ae>%n%b"
```

Add the original, complete, unedited AI session exports from every assessment-related session to `prompts/`. A generated summary is not a substitute. Capture genuine screenshots after the app is running and tested.

Create and verify a Git bundle from the actual repository root:

```powershell
git bundle create event-ticket-booking.bundle --all
git bundle verify event-ticket-booking.bundle
```

Do not include `.env`, credentials, access tokens, or private user data in the repository or bundle.
