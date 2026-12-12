[CmdletBinding()]
param([switch]$SkipStackStart)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
if (-not (Test-Path '.env')) { Copy-Item '.env.example' '.env' }
foreach ($key in @('ADMIN_EMAIL','ADMIN_PASSWORD')) {
  $line = Get-Content '.env' | Where-Object { $_ -match "^$key=" } | Select-Object -First 1
  if ($line) { [Environment]::SetEnvironmentVariable($key, ($line -replace "^$key=", '').Trim('"', "'"), 'Process') }
}
if (-not $SkipStackStart) { docker compose up --build -d; if ($LASTEXITCODE -ne 0) { throw 'docker compose up failed' } }
docker compose exec -T backend npm run seed
if ($LASTEXITCODE -ne 0) { throw 'Database seed failed' }
Push-Location frontend
try {
  npm install
  if ($LASTEXITCODE -ne 0) { throw 'Frontend npm install failed' }
  npx playwright install chromium
  if ($LASTEXITCODE -ne 0) { throw 'Playwright browser install failed' }
  npm run test:e2e
  if ($LASTEXITCODE -ne 0) { throw 'Playwright E2E tests failed' }
} finally { Pop-Location }
