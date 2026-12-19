#requires -Version 7.0
param(
 [ValidateSet('prepare','seed','verify','all')][string]$Action='verify',
 [ValidatePattern('^khoa-backlog-demo-realdata[a-z0-9-]*$')][string]$Project='khoa-backlog-demo-realdata',
 [string]$DataDir='.local/real-data',
 [string]$SourceDir='D:/University/nam3_ki2/C3',
 [string]$ImageTag='real-data-v1',
 [ValidatePattern('^10\.(?:[0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])$')][string]$SubnetPrefix='10.253'
)
$ErrorActionPreference='Stop'
$taskRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $taskRoot
try {
 $python=Join-Path $taskRoot '.tools/realdata-venv/Scripts/python.exe'
 if (!(Test-Path -LiteralPath $python)) { throw 'Create .tools/realdata-venv and install scripts/requirements-real-data.txt first. See docs/runbooks/real-data-seed.md.' }
 if ($Action -eq 'prepare' -or ($Action -eq 'all' -and !(Test-Path -LiteralPath (Join-Path $DataDir 'seed-data.json')))) {
  & $python scripts/real_data.py prepare --data-dir $DataDir --source-dir $SourceDir
  if ($LASTEXITCODE -ne 0) { throw 'Dataset preparation failed.' }
 }
 if ($Action -eq 'prepare') { return }
 & $python scripts/real_data.py validate-package --data-dir $DataDir
 if ($LASTEXITCODE -ne 0) { throw 'Invalid data package.' }
 $keys=@('HUY_SOURCE_ROOT','ASSESSMENT_TEST_DB_PASSWORD','PROGRESS_TEST_DB_PASSWORD','COMPOSE_PROJECT_NAME','COMPOSE_PATH_SEPARATOR','COMPOSE_FILE','COMPOSE_PROFILES','IMAGE_TAG','GATEWAY_PORT','GATEWAY_URL','FRONTEND_ORIGIN','DEMO_SUBNET_PREFIX','REAL_DATA_DIR')
 $previous=@{}
 foreach($key in $keys){$previous[$key]=[Environment]::GetEnvironmentVariable($key,'Process')}
 try {
  . "$PSScriptRoot/khoa-backlog-env.ps1" -HuySourceRoot $taskRoot -Project $Project -ImageTag $ImageTag
  $env:REAL_DATA_DIR=(Resolve-Path -LiteralPath $DataDir).Path.Replace('\','/')
  $env:GATEWAY_PORT='18090'; $env:GATEWAY_URL='http://127.0.0.1:18090'
  $env:FRONTEND_ORIGIN='http://127.0.0.1:5174'; $env:DEMO_SUBNET_PREFIX=$SubnetPrefix
  $env:COMPOSE_FILE+=';'+(Join-Path $taskRoot 'infra/kafka/compose.yaml')+';'+(Join-Path $taskRoot 'infra/compose.khoa-local-demo.yaml')+';'+(Join-Path $taskRoot 'infra/compose.real-data.yaml')
  if ($Action -eq 'all') {
   & docker compose config --quiet
   if($LASTEXITCODE -ne 0){throw 'Invalid Compose configuration.'}
   & docker compose build user content api assessment-live progress-live frontend
   if($LASTEXITCODE -ne 0){throw 'Build failed.'}
   & docker compose up -d --no-build --wait user content api assessment-live progress-live kafka frontend
   if($LASTEXITCODE -ne 0){throw 'Stack startup failed.'}
   & "$PSScriptRoot/bootstrap-admin.ps1" -Email 'admin@example.com'
   & "$PSScriptRoot/seed-content.ps1"
  }
  if($Action -in @('all','seed')) {
   & $python scripts/real_data.py seed --data-dir $DataDir --project $Project
   if($LASTEXITCODE -ne 0){throw 'Seed failed; checkpoint retained.'}
  }
  & $python scripts/real_data.py verify --data-dir $DataDir --project $Project
  if($LASTEXITCODE -ne 0){throw 'Verification failed.'}
  & "$PSScriptRoot/protect-test-secrets.ps1"
 } finally {foreach($key in $keys){[Environment]::SetEnvironmentVariable($key,$previous[$key],'Process')}}
} finally {Pop-Location}
