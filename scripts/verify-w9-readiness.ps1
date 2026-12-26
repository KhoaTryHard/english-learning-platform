#requires -Version 7.0
# Reuse the prepared W9 course on the selected Docker TEST project.
param(
 [Parameter(Mandatory=$true)][string]$State,
 [Parameter(Mandatory=$true)][string]$ReportDirectory,
 [string]$Python = 'python'
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$w9Reports = (Resolve-Path -LiteralPath $ReportDirectory).Path
$allowed = (Join-Path $root '.tools') + [IO.Path]::DirectorySeparatorChar
if (-not $w9Reports.StartsWith($allowed,[StringComparison]::OrdinalIgnoreCase) -or
    (Test-Path -LiteralPath (Join-Path $w9Reports 'readiness-input.json'))) {
 throw 'Choose an unused readiness location under this checkout .tools.'
}
$assessmentPort = 8090 + [int]$env:TEST_PORT_OFFSET
$previousLive = $env:RUN_LIVE_ASSESSMENT
function Invoke-W9Command([string]$Name,[string]$Executable,[string[]]$Arguments) {
 Write-Host "W9: $Name"
 & $Executable @Arguments *> (Join-Path $w9Reports "$Name.log")
 if ($LASTEXITCODE -ne 0) { throw "$Name failed; inspect the local log and sanitized report." }
}
function Wait-W9Health([int]$Port) {
 for ($w9Try=0; $w9Try -lt 90; $w9Try++) {
  try {
   $w9Health = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/actuator/health" -TimeoutSec 3
   if ($w9Health.status -eq 'UP') { return }
  } catch { }
  Start-Sleep -Seconds 1
 }
 throw "TEST service on port $Port did not recover."
}
function Invoke-W9Readiness([string]$Phase,[string]$Manifest) {
 Write-Host "W9: readiness-$Phase"
 & "$PSScriptRoot/verify-readiness-live.ps1" -FrontendOrigin $env:FRONTEND_ORIGIN -Phase $Phase -Manifest $Manifest -Report (Join-Path $w9Reports "readiness-$Phase.json") *> (Join-Path $w9Reports "readiness-$Phase.log")
}
Push-Location $root
try {
 & $Python -c "import sys; sys.path.insert(0,'scripts'); from test_runtime import require_docker_test; require_docker_test(['content','user','assessment-live','assessment-db'])"
 if ($LASTEXITCODE -ne 0) { throw 'Invalid TEST runtime.' }
 $binding = & docker compose port assessment-live 8090
 if ($LASTEXITCODE -ne 0 -or $binding -ne "127.0.0.1:$assessmentPort") { throw 'Unexpected Assessment endpoint.' }
 $env:RUN_LIVE_ASSESSMENT = '1'
 $w9Fixture = Get-Content -LiteralPath $State -Raw | ConvertFrom-Json
 $w9Manifest = Join-Path $w9Reports 'readiness-input.json'
 $w9BackendSha = (& git rev-parse HEAD).Trim()
 $w9OwnerSha = (& git -C $env:HUY_SOURCE_ROOT rev-parse HEAD).Trim()
 $w9AssessmentContainer = (& docker compose ps -q assessment-live).Trim()
 $w9AssessmentImage = (& docker inspect --format '{{.Image}}' $w9AssessmentContainer).Trim()
 $w9DbVersion = (& docker compose exec -T assessment-db psql -U assessment -d assessment_db -At -c 'SHOW server_version').Trim()
 $w9Migration = @(& docker compose exec -T assessment-db psql -U assessment -d assessment_db -At -c 'SELECT version,success FROM flyway_schema_history ORDER BY installed_rank')
 if ($LASTEXITCODE -ne 0 -or ($w9Migration -join ',') -notin @('1|t','1|t,2|t')) { throw 'Assessment migration must be observed successful.' }
 @{
  environment='TEST'; runtimeMode='DOCKER'; backendSha=$w9BackendSha
  gatewayUrl=$env:GATEWAY_URL; assessmentUrl="http://127.0.0.1:$assessmentPort"; assessmentUrlFromContent='http://assessment-live:8090'
  courseId=$w9Fixture.courseId; levelId=$w9Fixture.levelId
  assessment=@{kind='LIVE';sourceSha=$w9OwnerSha;image=$w9AssessmentImage;dbEngine="PostgreSQL $w9DbVersion";migration=($w9Migration -join ',');seedCommand='verify-assessment-live.py --phase seed (Admin API)';runtimeEvidence='Docker image and observed Flyway history in readiness reports'}
 } | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $w9Manifest -Encoding utf8
 Invoke-W9Readiness 'prepare' $w9Manifest
 $w9Prepared = "$w9Manifest.prepared.json"
 Invoke-W9Command 'readiness-seed' $Python @('scripts/verify-assessment-live.py','--phase','seed','--manifest',$w9Prepared,'--report',(Join-Path $w9Reports 'readiness-seed.json'))
 Invoke-W9Readiness 'online' $w9Prepared
 try {
  Invoke-W9Command 'assessment-stop' 'docker' @('compose','stop','assessment-live')
  Invoke-W9Readiness 'service-down' $w9Prepared
 } finally {
  Invoke-W9Command 'assessment-start' 'docker' @('compose','start','assessment-live')
  Wait-W9Health $assessmentPort
 }
 try {
  Invoke-W9Command 'assessment-db-stop' 'docker' @('compose','stop','assessment-db')
  Invoke-W9Readiness 'database-down' $w9Prepared
 } finally {
  Invoke-W9Command 'assessment-db-start' 'docker' @('compose','start','assessment-db')
  Wait-W9Health $assessmentPort
 }
 Invoke-W9Readiness 'recovery' $w9Prepared
 Invoke-W9Command 'retry-security' $Python @('scripts/verify-assessment-live.py','--phase','retry','--manifest',$w9Prepared,'--report',(Join-Path $w9Reports 'retry-security.json'))
} finally {
 [Environment]::SetEnvironmentVariable('RUN_LIVE_ASSESSMENT',$previousLive,'Process')
 Pop-Location
}
