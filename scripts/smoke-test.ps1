[CmdletBinding()]
param(
  [string]$BaseUrl = 'http://localhost:4000/api',
  [string]$AdminEmail = 'admin@example.com',
  [string]$AdminPassword = ''
)
$ErrorActionPreference = 'Stop'

function Request($Method, $Path, $Body = $null, $Token = $null, $Headers = @()) {
  $h = @{}
  if ($Token) { $h.Authorization = "Bearer $Token" }
  if ($Headers) { foreach ($key in $Headers.Keys) { $h[$key] = $Headers[$key] } }
  $requestArgs = @{ Method = $Method; Uri = "$BaseUrl$Path"; Headers = $h; ContentType = 'application/json'; ErrorAction = 'Stop' }
  if ($null -ne $Body) { $requestArgs.Body = ($Body | ConvertTo-Json -Depth 10) }
  return Invoke-RestMethod @requestArgs
}

if (-not $AdminPassword) {
  if (Test-Path "$PSScriptRoot/../.env") {
    $line = Get-Content "$PSScriptRoot/../.env" | Where-Object { $_ -match '^ADMIN_PASSWORD=' } | Select-Object -First 1
    if ($line) { $AdminPassword = ($line -replace '^ADMIN_PASSWORD=', '').Trim('"', "'") }
  }
}
if (-not $AdminPassword) { throw 'Pass -AdminPassword or set ADMIN_PASSWORD in the root .env file.' }

Write-Host 'Checking API readiness...' -ForegroundColor Cyan
$ready = Invoke-RestMethod "$BaseUrl/ready"
if ($ready.status -ne 'ready') { throw 'API is not ready' }

$admin = Request POST '/auth/login' @{ email = $AdminEmail; password = $AdminPassword }
$adminToken = $admin.token
if (-not $adminToken) { throw 'Admin login did not return a token. Check seed and .env credentials.' }

$suffix = [guid]::NewGuid().ToString('N')
$userEmail = "smoke-$suffix@example.test"
$userPassword = 'Smoke-Test-42!'
$user = Request POST '/auth/register' @{ name = 'Smoke Test User'; email = $userEmail; password = $userPassword }
$userToken = $user.token
if (-not $userToken) { throw 'Registration did not return a token.' }

$eventCode = "SMOKE-$($suffix.Substring(0, 12))"
$event = Request POST '/events' @{
  eventCode = $eventCode; name = 'Automated Smoke Event'; venue = 'Smoke Test Arena'; category = 'Test'
  startsAt = (Get-Date).ToUniversalTime().AddDays(10).ToString('o'); pricePaise = 12500; availableSeats = 4
} $adminToken
$eventId = $event.event.id
if (-not $eventId) { throw 'Admin event creation failed.' }

$before = (Request GET "/events/$eventId").event.availableSeats
$booking = Request POST "/events/$eventId/book" @{ tickets = 2 } $userToken @{ 'Idempotency-Key' = "smoke-book-$suffix" }
if ($booking.booking.totalPaise -ne 25000) { throw 'Booking price snapshot/total is incorrect.' }
$afterBook = (Request GET "/events/$eventId").event.availableSeats
if ($afterBook -ne ($before - 2)) { throw 'Inventory did not decrease by exactly two.' }

$mine = Request GET '/bookings/me' $null $userToken
if (-not ($mine.bookings | Where-Object { $_.id -eq $booking.booking.id })) { throw 'Booking is missing from My Bookings API.' }

$cancel = Request POST "/bookings/$($booking.booking.id)/cancel" @{} $userToken @{ 'Idempotency-Key' = "smoke-cancel-$suffix" }
if ($cancel.booking.status -ne 'CANCELLED') { throw 'Cancellation did not set CANCELLED status.' }
$afterCancel = (Request GET "/events/$eventId").event.availableSeats
if ($afterCancel -ne $before) { throw 'Cancellation did not restore inventory exactly.' }

Write-Host 'PASS: readiness, admin login, registration, admin event creation, booking, price snapshot, My Bookings, cancellation and inventory restoration.' -ForegroundColor Green
Write-Host "Smoke test event code: $eventCode"
Write-Host "Smoke test user: $userEmail"
Write-Warning 'The smoke test leaves its test user and event in the database for auditability. Remove them manually if desired.'
