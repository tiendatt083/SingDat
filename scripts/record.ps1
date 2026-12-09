param(
  [Parameter(Mandatory=$true)][string]$Label,
  [Parameter(Mandatory=$true)][string]$Executable,
  [Parameter(ValueFromRemainingArguments=$true)][string[]]$Arguments
)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $projectRoot
$evidenceRoot = Join-Path $projectRoot 'docs/evidence/M8'
New-Item -ItemType Directory -Path $evidenceRoot -Force | Out-Null
if ($Label -notmatch '^[a-zA-Z0-9-]+$') { throw 'Label must be a safe filename' }
$started = [DateTimeOffset]::UtcNow.ToString('o')
$logPath = Join-Path $evidenceRoot ($Label + '.log')
$ErrorActionPreference = 'Continue'
& $Executable @Arguments 2>&1 | Tee-Object -FilePath $logPath
$resultCode = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($null -eq $resultCode) { $resultCode = 0 }
$gitSHA = $null
if (Test-Path -LiteralPath (Join-Path $projectRoot '.git')) { $gitSHA = (& git rev-parse HEAD 2>$null) }
$record = [ordered]@{label=$Label;executable=$Executable;arguments=$Arguments;cwd=$projectRoot;startedAtUTC=$started;finishedAtUTC=[DateTimeOffset]::UtcNow.ToString('o');exitCode=$resultCode;log=('docs/evidence/M8/' + $Label + '.log');gitSHA=$gitSHA}
$record | ConvertTo-Json -Compress -Depth 5 | Add-Content -LiteralPath (Join-Path $evidenceRoot 'commands.jsonl') -Encoding utf8
exit $resultCode
