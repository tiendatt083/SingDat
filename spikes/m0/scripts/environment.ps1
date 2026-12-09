$ErrorActionPreference = 'Stop'
$sdkCandidates = @('C:\tizen-studio', (Join-Path $env:USERPROFILE 'tizen-studio'), 'C:\tizen-sdk', (Join-Path $env:USERPROFILE 'tizen-sdk'))
$toolsFound = @(Get-Command node,npm,git,python,java,tizen,sdb -ErrorAction SilentlyContinue | Select-Object Name,Source)
$sensitiveEnvNames = @(Get-ChildItem Env: | Where-Object { $_.Name -match '^(CLOUDFLARE_|CF_API_|YOUTUBE_|TIZEN_)' } | Select-Object -ExpandProperty Name)
$result = [ordered]@{
  atUTC=[DateTimeOffset]::UtcNow.ToString('o')
  clientTimezone='Asia/Saigon'
  os=(Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,OSArchitecture)
  cpu=(Get-CimInstance Win32_Processor | Select-Object Name,AddressWidth)
  node=(& node --version)
  npm=(& npm.cmd --version)
  tools=$toolsFound
  sdkCandidates=@($sdkCandidates | ForEach-Object { @{path=$_;exists=(Test-Path -LiteralPath $_)} })
  cloudConfigurationEnvironmentVariableNames=$sensitiveEnvNames
  cloudConfigurationValuesRead=$false
  wranglerDefaultConfigPresent=@{
    userConfig=(Test-Path -LiteralPath (Join-Path $env:USERPROFILE '.config\.wrangler\config\default.toml'))
    appDataConfig=(Test-Path -LiteralPath (Join-Path $env:APPDATA 'xdg.config\.wrangler\config\default.toml'))
  }
  gitDirectoryPresent=(Test-Path -LiteralPath '../../.git')
  gitSHA=$null
  gitReason='Spec pack has no Git repository; use inventory SHA256 manifest'
  tv=@{model='UA55TU8100KXXV';firmwareOwnerReported='T-NKLUABC-2743.0, A2811712/011300, BT-S';firmwareObserved=$null;expectedModelYear=2020;expectedTizen='5.5';expectedChromium=69;actualRuntimeVerified=$false;sdkSelection='Studio 6.1 Windows x64 / TV Extension 10.0.0 / Certificate Extension >=2.0.73';tizenCliDetectedOnPATH=(@($toolsFound | Where-Object Name -match '^tizen(?:\.|$)').Count -gt 0);sdbDetectedOnPATH=(@($toolsFound | Where-Object Name -match '^sdb(?:\.|$)').Count -gt 0)}
}
$result | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath 'evidence/environment.json' -Encoding utf8
$result | ConvertTo-Json -Depth 8
