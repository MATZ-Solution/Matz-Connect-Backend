<#
.SYNOPSIS
  Gets a local MongoDB service running again when its data files make it crash on every start.

.DESCRIPTION
  A service can crash on every start while replaying its journal, for example after its data files
  were damaged by a power cut.

  This does NOT cure the CPU problem. On a CPU older than 2013 (such as a Sandy Bridge i5-2400),
  MongoDB 5.0 and newer stop with 0xC000001D ("illegal instruction") because they run a BMI2
  instruction the CPU lacks, so an empty data folder crashes again at its first write. There, use
  MongoDB 4.4 instead (README, "Older CPUs").

  This script moves the data files, never deleting them, into a sibling folder named
  "<data>-crashed-<time>", and starts the service with an empty data folder. The data folder keeps
  the permissions the service account needs. Afterwards run `npm run db:init-replica-set -w
  @matz/api`, then `npm run setup:admin`.

  Run from an elevated PowerShell. Local development only: production runs on MongoDB Atlas, and
  any computer with a 2013-or-newer CPU is unaffected.
#>
[CmdletBinding()]
param(
  [string]$ServiceName = 'MongoDB'
)

$ErrorActionPreference = 'Stop'

$service = Get-CimInstance -ClassName Win32_Service -Filter "Name='$ServiceName'"
if (-not $service) {
  throw "The '$ServiceName' service was not found. Install MongoDB Community Server first."
}
if ($service.PathName -notmatch '--config\s+"([^"]+)"') {
  throw "Could not find the config file in the service command line: $($service.PathName)"
}
$configPath = $Matches[1]
$config = Get-Content -LiteralPath $configPath -Raw
if ($config -notmatch '(?m)^\s*dbPath:\s*(.+?)\s*$') {
  throw "Could not find storage.dbPath in $configPath"
}
$dataPath = $Matches[1].Trim('"', "'")

if ((Get-Service -Name $ServiceName).Status -ne 'Stopped') {
  Stop-Service -Name $ServiceName
}

$files = @(Get-ChildItem -LiteralPath $dataPath -Force)
if ($files.Count -gt 0) {
  $backupPath = "$dataPath-crashed-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
  New-Item -ItemType Directory -Path $backupPath | Out-Null
  $files | Move-Item -Destination $backupPath
  Write-Host "Moved $($files.Count) data files to $backupPath"
}

Start-Service -Name $ServiceName
Start-Sleep -Seconds 5
$status = (Get-Service -Name $ServiceName).Status
Write-Host "Service '$ServiceName' is $status."
if ($status -ne 'Running') {
  throw "MongoDB did not stay running. See the log named in $configPath."
}
Write-Host 'Next: npm run db:init-replica-set -w @matz/api, then npm run setup:admin'
