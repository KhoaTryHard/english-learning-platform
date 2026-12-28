#requires -Version 7.0
# Run the toeic-courses-v2 package on its own local stack: separate project, volumes, port and subnet.
param(
 [ValidateSet('all','start','seed','verify','stop','status')][string]$Action = 'status',
 [string]$DataDir = (Join-Path $PSScriptRoot '../.local/toeic-v2'),
 [ValidatePattern('^khoa-backlog-demo-[a-z0-9-]+$')][string]$Project = 'khoa-backlog-demo-courses',
 [ValidatePattern('^[a-z0-9][a-z0-9_.-]*$')][string]$ImageTag = 'course-only',
 [ValidatePattern('^10\.(?:[0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])$')][string]$SubnetPrefix = '10.252',
 [switch]$SkipBuild
)
$ErrorActionPreference = 'Stop'
if ($Action -in 'status','stop') {
 & "$PSScriptRoot/khoa-local-demo.ps1" -Action $Action -Project $Project
 exit
}
$root = (Resolve-Path "$PSScriptRoot/..").Path
$data = (Resolve-Path -LiteralPath $DataDir).Path
$keys = @('HUY_SOURCE_ROOT','ASSESSMENT_TEST_DB_PASSWORD','PROGRESS_TEST_DB_PASSWORD','COMPOSE_PROJECT_NAME',
 'COMPOSE_PATH_SEPARATOR','COMPOSE_FILE','COMPOSE_PROFILES','IMAGE_TAG','GATEWAY_PORT','GATEWAY_URL',
 'FRONTEND_ORIGIN','DEMO_SUBNET_PREFIX','REAL_DATA_DIR','PYTHONUTF8')
$previous = @{}
foreach ($key in $keys) { $previous[$key] = [Environment]::GetEnvironmentVariable($key,'Process') }
function Invoke-Checked([string]$Program, [string[]]$Arguments) {
 & $Program @Arguments
 if ($LASTEXITCODE -ne 0) { throw "$Program failed: $($Arguments[0..1] -join ' ')" }
}
Push-Location $root
try {
 $env:PYTHONUTF8 = '1'
 if ($Action -in 'all','start') {
  . "$PSScriptRoot/khoa-backlog-env.ps1" -HuySourceRoot $root -Project $Project -ImageTag $ImageTag
  $env:DEMO_SUBNET_PREFIX = $SubnetPrefix
  $env:REAL_DATA_DIR = $data.Replace('\','/')
  $env:GATEWAY_PORT = '18090'
  $env:GATEWAY_URL = 'http://127.0.0.1:18090'
  $env:FRONTEND_ORIGIN = 'http://127.0.0.1:5174'
  foreach ($file in 'infra/kafka/compose.yaml','infra/compose.khoa-local-demo.yaml','infra/compose.real-data.yaml') {
   $env:COMPOSE_FILE += ';' + (Join-Path $root $file)
  }
  $services = @('user','content','api','assessment-live','progress-live','frontend')
  if (-not $SkipBuild) { Invoke-Checked docker (@('compose','build') + $services) }
  Invoke-Checked docker (@('compose','up','-d','--no-build','--wait','kafka') + $services)
  & "$PSScriptRoot/bootstrap-admin.ps1" -Email 'admin@example.com'
  & "$PSScriptRoot/seed-content.ps1"
 }
 $step = @{ all='all'; seed='all'; verify='verify' }[$Action]
 if ($step) { Invoke-Checked python @("$PSScriptRoot/seed-real-data.py",$step,'--data-dir',$data) }
 Write-Host 'UI: http://127.0.0.1:5174 ; admin@example.com, password in .secrets/admin_password'
} finally {
 foreach ($key in $keys) { [Environment]::SetEnvironmentVariable($key,$previous[$key],'Process') }
 Pop-Location
}
