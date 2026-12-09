param(
  [Parameter(Mandatory=$true)][string]$Label,
  [Parameter(Mandatory=$true)][string]$Executable,
  [Parameter(ValueFromRemainingArguments=$true)][string[]]$Arguments
)
$ErrorActionPreference = 'Stop'
$spikeRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $spikeRoot
$evidenceRoot = Join-Path $spikeRoot 'evidence'
New-Item -ItemType Directory -Path $evidenceRoot -Force | Out-Null
if ($Label -notmatch '^[a-zA-Z0-9-]+$') { throw 'Label must be a safe filename' }
$started = [DateTimeOffset]::UtcNow.ToString('o')
$logPath = Join-Path $evidenceRoot ($Label + '.log')
$ErrorActionPreference = 'Continue'
& $Executable @Arguments 2>&1 | Tee-Object -FilePath $logPath
$resultCode = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($null -eq $resultCode) { $resultCode = 0 }
$record = [ordered]@{ label=$Label; executable=$Executable; arguments=$Arguments; cwd=$spikeRoot; startedAtUTC=$started; finishedAtUTC=[DateTimeOffset]::UtcNow.ToString('o'); exitCode=$resultCode; log=('evidence/' + $Label + '.log'); gitSHA=$null; gitReason='Source pack has no .git repository' }
$record | ConvertTo-Json -Compress -Depth 5 | Add-Content -LiteralPath (Join-Path $evidenceRoot 'commands.jsonl') -Encoding utf8
exit $resultCode
