<#
.SYNOPSIS
  Turns the local MongoDB Windows service into a single-node replica set.

.DESCRIPTION
  MATZ Daily Log uses MongoDB transactions (for the audit log and the D21 safety rules), and
  transactions need a replica set. MongoDB Atlas already provides one; this script does the
  same for a local MongoDB Community Server installed as a Windows service.

  Run once from an elevated PowerShell, then run `npm run db:init-replica-set` (not elevated).
  Safe to run again: it changes nothing if replication is already configured.
#>
[CmdletBinding()]
param(
  [string]$ReplicaSetName = 'rs0',
  [string]$ServiceName = 'MongoDB'
)

$ErrorActionPreference = 'Stop'

$service = Get-CimInstance -ClassName Win32_Service -Filter "Name='$ServiceName'"
if (-not $service) {
  throw "The '$ServiceName' service was not found. Install MongoDB Community Server first."
}

# The service command line looks like: "C:\...\mongod.exe" --config "C:\...\mongod.cfg" --service
if ($service.PathName -notmatch '--config\s+"([^"]+)"') {
  throw "Could not find the config file in the service command line: $($service.PathName)"
}
$configPath = $Matches[1]

$config = Get-Content -LiteralPath $configPath -Raw
if ($config -match '(?m)^replication:') {
  Write-Host "Replication is already configured in $configPath"
}
else {
  $block = "replication:`r`n  replSetName: $ReplicaSetName"
  if ($config -match '(?m)^#replication:.*$') {
    $config = $config -replace '(?m)^#replication:.*$', $block
  }
  else {
    $config = $config.TrimEnd() + "`r`n`r`n$block`r`n"
  }
  Set-Content -LiteralPath $configPath -Value $config -Encoding ascii -NoNewline
  Write-Host "Added replica set '$ReplicaSetName' to $configPath"
}

Restart-Service -Name $ServiceName
Write-Host "Service '$ServiceName' is $((Get-Service -Name $ServiceName).Status)."
