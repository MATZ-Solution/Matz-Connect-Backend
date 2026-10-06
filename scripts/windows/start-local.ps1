<#
.SYNOPSIS
  Starts MATZ Daily Log on this computer and opens it in the browser.

.DESCRIPTION
  Starts the local database and the demo server (each in its own window, so their output stays
  visible), waits 5 seconds, then opens http://localhost:4100 as soon as the app answers.

  It shows the same app as the deployed one: the app is built again whenever the code has changed
  since the last build, and the demo company (the same people, teams and weeks of entries as the
  deployed demo, with the same sign-ins and password) is filled in the first time, when the
  database is empty. Links in emails open this same address.

  Sign-in emails (invitations and password resets) go out the way apps/api/.env.demo says
  (MAIL_TRANSPORT): through Gmail, or, with MAIL_TRANSPORT=console, written to the server window.

  A part that is already running is left alone. To stop the app, press Ctrl+C in the server
  window and then in the database window (the database then shuts down cleanly), and close them.

  The settings (database, password, mail) are in apps/api/.env.demo. Local use only.

.PARAMETER Rebuild
  Build the app again before starting, even if the code has not changed.

.PARAMETER Reseed
  Clear the demo database and fill it again with fresh dates, so the latest weeks have entries.
  This removes anything added to that database by hand.

.PARAMETER NoBrowser
  Start everything but do not open the browser.
#>
[CmdletBinding()]
param(
  [switch]$Rebuild,
  [switch]$Reseed,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$databasePort = 27017
$appUrl = 'http://localhost:4100'
$startDelaySeconds = 5
$startupLimitSeconds = 90
$companyName = 'MATZ Solutions'
# Marks the end of a successful build; the app is rebuilt when any code is newer than this.
$buildStamp = 'apps/api/dist/.local-build'

function Test-PortOpen([int]$Port) {
  $client = [System.Net.Sockets.TcpClient]::new()
  try {
    return $client.ConnectAsync('127.0.0.1', $Port).Wait(500) -and $client.Connected
  } catch {
    return $false
  } finally {
    $client.Dispose()
  }
}

# True when the app is built and nothing it is built from has changed since, so the script never
# opens an old screen (an old build once showed the old logo).
function Test-BuildCurrent {
  $outputs = @('apps/api/dist/server.js', 'apps/web/dist/index.html', $buildStamp)
  foreach ($output in $outputs) { if (-not (Test-Path $output)) { return $false } }
  $sources = @('packages/shared/src', 'apps/api/src', 'apps/web/src', 'apps/web/public') |
    Where-Object { Test-Path $_ }
  $files = @(Get-ChildItem $sources -Recurse -File) +
    @(Get-Item 'package-lock.json', 'apps/web/index.html', 'apps/web/vite.config.ts')
  $newest = ($files | Measure-Object -Property LastWriteTime -Maximum).Maximum
  return $newest -le (Get-Item $buildStamp).LastWriteTime
}

function Test-AppAnswers {
  try {
    return (Invoke-WebRequest -Uri "$appUrl/api/v1/health" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200
  } catch {
    return $false
  }
}

# Waits until $Condition returns true, or throws after $Seconds.
function Wait-Until([scriptblock]$Condition, [string]$What, [int]$Seconds) {
  $deadline = (Get-Date).AddSeconds($Seconds)
  while (-not (& $Condition)) {
    if ((Get-Date) -gt $deadline) {
      throw "$What did not start within $Seconds seconds. Look at its window for the reason."
    }
    Start-Sleep -Milliseconds 500
  }
}

# A window that stays open, so the output and any error can be read.
function Start-Window([string]$Title, [string]$Command) {
  $inner = "`$Host.UI.RawUI.WindowTitle = '$Title'; $Command"
  Start-Process powershell.exe -WorkingDirectory $root `
    -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', "`"$inner`""
}

try {
  Set-Location $root
  Write-Host 'MATZ Daily Log' -ForegroundColor Cyan

  # The build, the server and the seed all read these; set here they win over the .env files, so
  # the screen, the company name and the links in emails are the deployed app's.
  if (-not $env:COMPANY_NAME) { $env:COMPANY_NAME = $companyName }
  $env:APP_ORIGIN = $appUrl

  $rebuilt = $false
  if ($Rebuild -or -not (Test-BuildCurrent)) {
    Write-Host 'Building the app, because the code has changed (a minute or two)...'
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'The build failed. The messages above say why.' }
    Set-Content -Path $buildStamp -Value (Get-Date -Format o)
    $rebuilt = $true
  } else {
    Write-Host 'App: already built from the current code.'
  }

  if (Test-PortOpen $databasePort) {
    Write-Host 'Database: already running.'
  } else {
    Write-Host 'Database: starting...'
    Start-Window 'MATZ Daily Log - database' 'npm run db:dev -w @matz/api'
    Wait-Until { Test-PortOpen $databasePort } 'The database' 30
  }

  # Fills an empty database with the demo company; leaves one that has people in it alone.
  $seedArguments = if ($Reseed) { ' -- --reset' } else { '' }
  Write-Host 'Demo data: checking...'
  $seedOutput = cmd /c "npm run demo:seed -w @matz/api$seedArguments 2>&1"
  if ($LASTEXITCODE -ne 0) {
    $seedOutput | ForEach-Object { Write-Host $_ }
    throw 'The demo data could not be set up. The messages above say why.'
  }
  Write-Host ($(if ($Reseed) { 'Demo data: filled in again.' } else { 'Demo data: ready.' }))

  if (Test-AppAnswers) {
    if ($rebuilt) {
      Write-Host 'Server: already running from before the rebuild. Close its window and run this again to use the new build.' -ForegroundColor Yellow
    } else {
      Write-Host 'Server: already running.'
    }
  } else {
    Write-Host 'Server: starting...'
    Start-Window 'MATZ Daily Log - server (emails appear here)' 'npm run demo:start -w @matz/api'
  }

  for ($left = $startDelaySeconds; $left -gt 0; $left--) {
    Write-Host "Opening the app in $left..."
    Start-Sleep -Seconds 1
  }
  Wait-Until { Test-AppAnswers } 'The server' $startupLimitSeconds

  if ($NoBrowser) {
    Write-Host "Ready at $appUrl" -ForegroundColor Green
  } else {
    Start-Process $appUrl
    Write-Host "Opened $appUrl" -ForegroundColor Green
  }
  Start-Sleep -Seconds 2
} catch {
  Write-Host ''
  Write-Host $_.Exception.Message -ForegroundColor Red
  Read-Host 'Press Enter to close'
  exit 1
}
