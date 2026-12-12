[CmdletBinding()]
param(
  [switch]$SkipDocker,
  [switch]$SkipSmoke
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Invoke-Checked([string]$Label, [scriptblock]$Command) {
  Write-Host "`n=== $Label ===" -ForegroundColor Cyan
  & $Command
  if ($LASTEXITCODE -ne 0) { throw "$Label failed with exit code $LASTEXITCODE" }
}

if (-not (Test-Path '.env')) { Copy-Item '.env.example' '.env'; Write-Warning 'Created .env from example. Set a strong JWT_ACCESS_SECRET and ADMIN_PASSWORD before continuing.' }
if (-not $SkipDocker) {
  Invoke-Checked 'Build and start PostgreSQL, backend and frontend' { docker compose up --build -d }
  Invoke-Checked 'Backend TypeScript typecheck' { docker compose exec -T backend npm run typecheck }
  Invoke-Checked 'Backend production build' { docker compose exec -T backend npm run build }
  Invoke-Checked 'All backend unit and PostgreSQL integration tests with coverage' { docker compose exec -T backend npm run test:coverage:all }
  Invoke-Checked 'Frontend and service container status' { docker compose ps }
  if (-not $SkipSmoke) {
    Invoke-Checked 'End-to-end REST smoke test' { & "$PSScriptRoot/smoke-test.ps1" }
    Invoke-Checked 'Playwright browser E2E tests' { & "$PSScriptRoot/run-e2e.ps1" -SkipStackStart }
  }
} else {
  Write-Warning 'Docker tests skipped by request. Run backend and frontend checks manually; DB integration tests require PostgreSQL.'
}
if (-not $SkipDocker) { Write-Host "`nAll requested commands completed successfully." -ForegroundColor Green }
