$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $root
$os=Get-CimInstance Win32_OperatingSystem
$result=[ordered]@{
 atUTC=[DateTimeOffset]::UtcNow.ToString('o'); clientDate='2026-12-09'; timezone='Asia/Saigon'
 os=$os.Caption; osVersion=$os.Version; architecture=$os.OSArchitecture
 nodeAvailable=($null -ne (Get-Command node -ErrorAction SilentlyContinue))
 electronBinaryAvailable=(Test-Path -LiteralPath node_modules/electron/dist/electron.exe)
 electronBuilderAvailable=(Test-Path -LiteralPath node_modules/electron-builder/package.json)
 windowsSandboxOnPath=($null -ne (Get-Command WindowsSandbox.exe -ErrorAction SilentlyContinue))
 existingOwnerEnrollment=(Test-Path -LiteralPath (Join-Path $env:APPDATA 'KaraokeSystemV22/host-credential.bin'))
 installerExists=(Test-Path -LiteralPath dist/installers/Karaoke-Setup.exe)
 cleanWindowsWithoutNode='NOT AVAILABLE/NOT TESTED: current build machine has Node; PATH masking is not a clean install test'
 actualNativePlayback='BLOCKED: no binary/cloud/provider verification; local player identity still pending M0'
 actualTvExeRooms='BLOCKED physical TV; local cross-platform DO fixture evidence separate'
 signing='No code-signing certificate/service requested or configured by this work'
}
New-Item -ItemType Directory -Path docs/evidence/M8 -Force | Out-Null
$result | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath docs/evidence/M8/desktop-preflight.json -Encoding utf8
$result | ConvertTo-Json -Depth 4
