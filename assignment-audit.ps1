[CmdletBinding()]
param(
    [string]$ProjectRoot = (Get-Location).Path,
    [switch]$RunBackendChecks,
    [switch]$RunFrontendChecks,
    [switch]$RunE2E,
    [switch]$OpenReport
)

$ErrorActionPreference = 'Continue'
$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$ReportDir = Join-Path $ProjectRoot 'reports'
New-Item -ItemType Directory -Force -Path $ReportDir | Out-Null
$ReportPath = Join-Path $ReportDir 'assignment-audit.md'
$Results = [System.Collections.Generic.List[object]]::new()

function Add-Check {
    param([string]$Area, [string]$Item, [bool]$Passed, [string]$Detail)
    $Results.Add([pscustomobject]@{
        Area = $Area
        Item = $Item
        Status = $(if ($Passed) { 'PASS' } else { 'ACTION REQUIRED' })
        Detail = $Detail
    })
}

function Test-File {
    param([string]$RelativePath, [string]$Area = 'Submission files')
    $full = Join-Path $ProjectRoot $RelativePath
    $ok = Test-Path -LiteralPath $full -PathType Leaf
    Add-Check $Area $RelativePath $ok $(if ($ok) { 'File exists' } else { 'Missing file' })
}

function Test-DirectoryHasFiles {
    param([string]$RelativePath, [string]$Area)
    $full = Join-Path $ProjectRoot $RelativePath
    $items = @()
    if (Test-Path -LiteralPath $full -PathType Container) {
        $items = @(Get-ChildItem -LiteralPath $full -File -Recurse -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -notin @('.gitkeep', 'README.txt') })
    }
    $ok = $items.Count -gt 0
    Add-Check $Area "$RelativePath contains actual evidence" $ok $(if ($ok) { "$($items.Count) file(s) found" } else { 'Only placeholders or directory missing; add original evidence' })
}

function Test-ReadmeHeading {
    param([string]$Pattern, [string]$Label, [string]$Readme)
    $ok = $Readme -match $Pattern
    Add-Check 'README' $Label $ok $(if ($ok) { 'Section/keyword found' } else { 'Add this section to README.md' })
}

function Invoke-LoggedCommand {
    param([string]$Name, [string]$WorkingDirectory, [string]$Command, [string[]]$Arguments)
    Push-Location $WorkingDirectory
    try {
        $output = & $Command @Arguments 2>&1
        $exitCode = $LASTEXITCODE
        $text = ($output | Out-String).Trim()
        $passed = ($exitCode -eq 0)
        Add-Check 'Executed verification' $Name $passed ("Exit code: $exitCode`n" + $text)
    }
    catch {
        Add-Check 'Executed verification' $Name $false $_.Exception.Message
    }
    finally {
        Pop-Location
    }
}

Write-Host "`nTicket Booking Assessment - Submission Audit" -ForegroundColor Cyan
Write-Host "Project: $ProjectRoot`n"

# Required core documentation and evidence
$requiredFiles = @(
    'README.md',
    'docs/HLD.md',
    'docs/database-design.md',
    'docs/api-contract.md',
    'docs/testing.md',
    'docs/acceptance-matrix.md',
    'docs/capacity-estimation.md',
    'reports/test-report.md',
    '.github/workflows/ci.yml',
    'docker-compose.yml',
    'backend/prisma/schema.prisma',
    'backend/src/app.ts',
    'backend/src/openapi.ts',
    'frontend/package.json',
    'backend/package.json',
    'scripts/test-all.ps1',
    'scripts/run-e2e.ps1'
)
foreach ($file in $requiredFiles) { Test-File $file }

# Supporting architecture documents
$supportingFiles = @(
    'docs/security.md',
    'docs/observability.md',
    'docs/deployment.md',
    'docs/hld-principles.md',
    'docs/git-workflow.md'
)
foreach ($file in $supportingFiles) { Test-File $file 'Architecture documentation' }

# Evidence folders
Test-DirectoryHasFiles 'prompts' 'AI-use evidence'
Test-DirectoryHasFiles 'screenshots' 'UI evidence'

# README quality checks
$readmePath = Join-Path $ProjectRoot 'README.md'
if (Test-Path -LiteralPath $readmePath) {
    $readme = Get-Content -LiteralPath $readmePath -Raw
    Test-ReadmeHeading '(?im)^#{1,6}\s+.*(AI Usage|My AI Usage)' 'My AI Usage section' $readme
    Test-ReadmeHeading '(?im)^#{1,6}\s+.*(setup|getting started|installation)' 'Setup instructions' $readme
    Test-ReadmeHeading '(?im)^#{1,6}\s+.*(test|testing)' 'Testing instructions' $readme
    Test-ReadmeHeading '(?im)^#{1,6}\s+.*(architecture|system design)' 'Architecture overview' $readme
    Test-ReadmeHeading '(?im)^#{1,6}\s+.*(assumptions|scope)' 'Assumptions/scope' $readme
}
else {
    Add-Check 'README' 'README content inspection' $false 'README.md is missing; create it'
}

# Verify important backend/frontend scripts exist in package manifests
foreach ($manifest in @('backend/package.json', 'frontend/package.json')) {
    $manifestPath = Join-Path $ProjectRoot $manifest
    if (Test-Path -LiteralPath $manifestPath) {
        try {
            $pkg = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
            $scripts = $pkg.scripts
            $hasBuild = $null -ne $scripts.build
            $hasTest = ($null -ne $scripts.test) -or ($null -ne $scripts.'test:coverage:all') -or ($null -ne $scripts.'test:e2e')
            Add-Check 'Package scripts' "$manifest build script" $hasBuild $(if ($hasBuild) { [string]$scripts.build } else { 'Add a build script' })
            Add-Check 'Package scripts' "$manifest test script" $hasTest $(if ($hasTest) { 'Test command(s) found' } else { 'Add test scripts' })
        }
        catch {
            Add-Check 'Package scripts' "$manifest JSON validity" $false $_.Exception.Message
        }
    }
}

# Search for assignment-critical features in source and schema.
$backendSource = Join-Path $ProjectRoot 'backend/src'
$schemaPath = Join-Path $ProjectRoot 'backend/prisma/schema.prisma'
if (Test-Path -LiteralPath $backendSource) {
    $sourceText = (Get-ChildItem -LiteralPath $backendSource -File -Recurse -Include *.ts,*.tsx |
        Get-Content -Raw -ErrorAction SilentlyContinue) -join "`n"
    $featureChecks = @(
        @{ Name = 'JWT/authentication implementation'; Pattern = 'signToken|jwt|Authorization' },
        @{ Name = 'Booking ownership/cancellation logic'; Pattern = 'userId|cancel|CANCELLED' },
        @{ Name = 'Inventory/concurrency safeguards'; Pattern = 'transaction|Serializable|updateMany|availableSeats' },
        @{ Name = 'Payment provider/idempotency implementation'; Pattern = 'idempotency|payment|webhook' },
        @{ Name = 'Event search/filter implementation'; Pattern = 'category|startsAt|pricePaise|search' }
    )
    foreach ($feature in $featureChecks) {
        $ok = $sourceText -match $feature.Pattern
        Add-Check 'Implementation spot-check' $feature.Name $ok $(if ($ok) { 'Matching implementation symbols found; manual review still required' } else { 'No matching symbols found; inspect implementation' })
    }
}
if (Test-Path -LiteralPath $schemaPath) {
    $schemaText = Get-Content -LiteralPath $schemaPath -Raw
    foreach ($model in @('User', 'Event', 'Booking')) {
        $ok = $schemaText -match "(?m)^model\s+$model\s*\{"
        Add-Check 'Database schema' "$model model" $ok $(if ($ok) { 'Model declaration found' } else { 'Model declaration missing' })
    }
}

# Check Git repository, clean/dirty status, and AI co-author trailers.
$gitDir = Join-Path $ProjectRoot '.git'
$gitAvailable = $false
if (Test-Path -LiteralPath $gitDir) {
    $gitAvailable = $true
    $branch = (& git -C $ProjectRoot branch --show-current 2>$null | Out-String).Trim()
    Add-Check 'Git' 'Git repository' $true "Branch: $branch"
    $commitCountText = (& git -C $ProjectRoot rev-list --count HEAD 2>$null | Out-String).Trim()
    $commitCount = 0
    [void][int]::TryParse($commitCountText, [ref]$commitCount)
    Add-Check 'Git' 'Commit history' ($commitCount -ge 1) "$commitCount commit(s) found"
    $trailers = (& git -C $ProjectRoot log -10 --format=%B 2>$null | Out-String)
    $hasAiTrailer = $trailers -match '(?im)^Co-authored-by:.*(ChatGPT|OpenAI|Claude|Copilot|AI)'
    Add-Check 'Git' 'AI co-author trailer in recent commits' $hasAiTrailer 'Assessment asks for an AI co-author trailer on AI-assisted commits; inspect every relevant commit'
    $status = (& git -C $ProjectRoot status --short 2>$null | Out-String).Trim()
    Add-Check 'Git' 'Working tree review' ($status.Length -eq 0) $(if ($status.Length -eq 0) { 'Working tree clean' } else { "Uncommitted changes exist:`n$status" })
}
else {
    Add-Check 'Git' 'Git repository' $false 'Initialize or clone the submission repository'
}

# Optional execution checks; all run from the project root or relevant package directory.
if ($RunBackendChecks) {
    Invoke-LoggedCommand 'Backend build' $ProjectRoot 'docker' @('compose','exec','-T','backend','npm','run','build')
    Invoke-LoggedCommand 'Backend typecheck' $ProjectRoot 'docker' @('compose','exec','-T','backend','npm','run','typecheck')
    Invoke-LoggedCommand 'Backend full coverage suite' $ProjectRoot 'docker' @('compose','exec','-T','backend','npm','run','test:coverage:all')
}
if ($RunFrontendChecks) {
    $front = Join-Path $ProjectRoot 'frontend'
    Invoke-LoggedCommand 'Frontend production build' $front 'npm' @('run','build')
}
if ($RunE2E) {
    $front = Join-Path $ProjectRoot 'frontend'
    Invoke-LoggedCommand 'Playwright E2E' $front 'npm' @('run','test:e2e')
}

# Produce a readable Markdown report.
$passedCount = @($Results | Where-Object Status -eq 'PASS').Count
$actionCount = @($Results | Where-Object Status -eq 'ACTION REQUIRED').Count
$lines = [System.Collections.Generic.List[string]]::new()
$lines.Add('# Event Ticket Booking - Assignment Audit')
$lines.Add('')
$lines.Add("- Generated: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')")
$lines.Add("- Project: ``$ProjectRoot``")
$lines.Add("- Checks passed: **$passedCount**")
$lines.Add("- Action required: **$actionCount**")
$lines.Add('')
$lines.Add('> This is an automated presence/keyword audit, not proof of correctness. Review each implementation and the assessment PDF manually before submission.')
$lines.Add('')
$groups = $Results | Group-Object Area
foreach ($group in $groups) {
    $lines.Add("## $($group.Name)")
    $lines.Add('')
    $lines.Add('| Status | Check | Detail |')
    $lines.Add('|---|---|---|')
    foreach ($item in $group.Group) {
        $detail = ($item.Detail -replace '\|','\|' -replace "`r?`n", '<br>')
        $lines.Add("| $($item.Status) | $($item.Item) | $detail |")
    }
    $lines.Add('')
}
$lines.Add('## Final manual sign-off')
$lines.Add('')
$lines.Add('- [ ] Compare every requirement in the assessment PDF against the acceptance matrix.')
$lines.Add('- [ ] Confirm no secrets, tokens, passwords, personal data, or local machine paths are committed.')
$lines.Add('- [ ] Confirm original AI conversation exports are placed in `prompts/`; do not replace them with summaries.')
$lines.Add('- [ ] Capture genuine application screenshots and place them in `screenshots/`.')
$lines.Add('- [ ] Verify README My AI Usage accurately describes tools, assistance, and personal reflection.')
$lines.Add('- [ ] Review all AI-assisted commits and add the required co-author trailer where applicable.')
$lines.Add('- [ ] Run the full test suite from a clean checkout and retain the final test report.')
$lines.Add('- [ ] Verify repository visibility/submission URL and any required deployment instructions.')
$lines.Add('')
$lines.Add('Automated checks do not verify business correctness, security, scalability, accessibility, or actual concurrency behavior. Those require code review and the relevant integration/load tests.')

[System.IO.File]::WriteAllLines($ReportPath, $lines, [System.Text.UTF8Encoding]::new($false))

Write-Host "`nAudit complete." -ForegroundColor Cyan
Write-Host "Passed: $passedCount" -ForegroundColor Green
Write-Host "Action required: $actionCount" -ForegroundColor Yellow
Write-Host "Report: $ReportPath" -ForegroundColor Cyan

if ($OpenReport) {
    Invoke-Item -LiteralPath $ReportPath
}
