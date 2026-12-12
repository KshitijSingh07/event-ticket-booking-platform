#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
if [[ ! -f .env ]]; then cp .env.example .env; echo 'Created .env; set a strong JWT_ACCESS_SECRET and ADMIN_PASSWORD before continuing.'; fi
docker compose up --build -d
docker compose exec -T backend npm run typecheck
docker compose exec -T backend npm run build
docker compose exec -T backend npm run test:coverage:all
docker compose ps
if command -v pwsh >/dev/null 2>&1; then pwsh -File scripts/smoke-test.ps1; pwsh -File scripts/run-e2e.ps1 -SkipStackStart; else echo 'PowerShell not found; run scripts/smoke-test.ps1 and scripts/run-e2e.ps1 on Windows.'; fi
echo 'All test commands completed successfully.'
