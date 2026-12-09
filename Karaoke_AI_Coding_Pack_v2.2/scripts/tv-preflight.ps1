$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $projectRoot
$result=[ordered]@{
 atUTC=[DateTimeOffset]::UtcNow.ToString('o'); os=[Environment]::OSVersion.VersionString
 sdkSelection='Studio 6.1 Windows x64; TV Extension 10.0.0; Certificate Extension >=2.0.73; selected in M0, not installation evidence'
 target='UA55TU8100KXXV; Tizen 5.5 / Chromium 69 per model-year docs; engine NOT measured'
 firmware='T-NKLUABC-2743.0, A2811712/011300, BT-S (owner-reported)'
 cliAvailable=($null -ne (Get-Command tizen -ErrorAction SilentlyContinue)); sdbAvailable=($null -ne (Get-Command sdb -ErrorAction SilentlyContinue))
 conventionalSdkPathExists=(Test-Path -LiteralPath 'C:\tizen-studio\tools\ide\bin\tizen.bat')
 certificateProfileConfigured=(-not [string]::IsNullOrWhiteSpace($env:TIZEN_SECURITY_PROFILE))
 hardware='BLOCKED: owner has no TV available'; signedWgt='NOT BUILT'; install='NOT RUN'; actualPlayback='NOT RUN'; laptopOff='NOT RUN'; cloudAndYoutube='Owner deferred configuration'
}
$result | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath docs/evidence/M8/tv-preflight.json -Encoding utf8
$result | ConvertTo-Json -Depth 4
