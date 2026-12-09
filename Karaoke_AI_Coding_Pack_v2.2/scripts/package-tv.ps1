param([string]$Config='.state/tv-package.json')
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $projectRoot
$cli=Get-Command tizen -ErrorAction SilentlyContinue
if ($null -eq $cli) { Write-Output 'BLOCKED M5: Tizen CLI unavailable. Install the selected Studio/TV/Certificate extensions manually; see docs/M5_SETUP.md.'; exit 2 }
$profile=$env:TIZEN_SECURITY_PROFILE
if ([string]::IsNullOrWhiteSpace($profile) -or $profile -notmatch '^[A-Za-z0-9_-]{1,64}$') { Write-Output 'BLOCKED M5: Set TIZEN_SECURITY_PROFILE to your existing Samsung certificate profile. No account/certificate is created by this script.'; exit 2 }
& node scripts/prepare-tv.mjs "--config=$Config"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$packageRoot=[IO.Path]::GetFullPath((Join-Path $projectRoot 'dist/tv-package'))
if (-not $packageRoot.StartsWith($projectRoot+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) { throw 'Package path outside workspace' }
& $cli.Source package -t wgt -s $profile -- $packageRoot
exit $LASTEXITCODE
