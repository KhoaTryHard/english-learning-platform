#requires -Version 7.0
param(
 [Parameter(Mandatory=$true)][ValidatePattern('^khoa-backlog-demo-[a-z0-9-]+$')][string]$Project,
 [Parameter(Mandatory=$true)][ValidatePattern('^10\.\d{1,3}$')][string]$SubnetPrefix,
 [string]$ImageTag='final-local',
 [ValidateRange(1024,65535)][int]$TestPostgresPort=5544,
 [string]$ReportDirectory=('.tools/final-'+(Get-Date -Format 'yyyyMMdd-HHmmss')),
 [string]$Python='python'
)
$ErrorActionPreference='Stop'
$finalRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$reportPath=[IO.Path]::GetFullPath((Join-Path $finalRoot $ReportDirectory))
$allowedReports=(Join-Path $finalRoot '.tools')+[IO.Path]::DirectorySeparatorChar
if (-not $reportPath.StartsWith($allowedReports,[StringComparison]::OrdinalIgnoreCase) -or (Test-Path -LiteralPath $reportPath)) {
 throw 'Select a new report directory inside .tools.'
}
function Invoke-Final([string]$Name,[string]$Program,[string[]]$Arguments) {
 Write-Host "Final: $Name"
 & $Program @Arguments *> (Join-Path $reportPath "$Name.log")
 if ($LASTEXITCODE -ne 0) { throw "$Name failed; inspect its retained log. No PASS receipt was created." }
}
Push-Location $finalRoot
try {
 if (-not (Test-Path (Join-Path $env:JAVA_HOME 'bin/javac.exe'))) { throw 'Set JAVA_HOME to JDK25.' }
 if (@(& git status --porcelain).Count) { throw 'Commit the reviewed source before final acceptance.' }
 $sourceSha=(& git rev-parse HEAD).Trim()
 $sourceTree=(& git rev-parse 'HEAD^{tree}').Trim()
 & $Python scripts/check-final-evidence.py
 if ($LASTEXITCODE -ne 0) { throw 'Published historical evidence failed integrity verification.' }
 $existing=@(& docker ps -aq --filter "label=com.docker.compose.project=$Project")
 if($LASTEXITCODE -ne 0){throw 'Docker Engine must be running.'}
 if($existing.Count){throw 'Full acceptance requires a new TEST project. Existing data is preserved; choose another project and non-overlapping subnet.'}
 New-Item -ItemType Directory -Path $reportPath | Out-Null
 . "$PSScriptRoot/final-env.ps1" -Project $Project -ImageTag $ImageTag -SubnetPrefix $SubnetPrefix -Faults
 & "$PSScriptRoot/protect-test-secrets.ps1"
 $unitContainer="$Project-unit-postgres"
 $unitSecret=Join-Path $finalRoot ".secrets/$unitContainer-password"
 if (-not (Test-Path -LiteralPath $unitSecret)) {
  [IO.File]::WriteAllText($unitSecret,[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)))
 }
 & "$PSScriptRoot/protect-test-secrets.ps1"
 $env:POSTGRES_PASSWORD=[IO.File]::ReadAllText($unitSecret).Trim()
 try {
  Invoke-Final 'unit-postgres-start' 'docker' @('run','-d','--name',$unitContainer,'--label',"final.test.project=$Project",'-e','POSTGRES_PASSWORD','-p',"127.0.0.1:${TestPostgresPort}:5432",'postgres:17')
 } finally { Remove-Item Env:POSTGRES_PASSWORD -ErrorAction SilentlyContinue }
 $unitReady=$false
 for($probe=0;$probe -lt 60;$probe++) {
  # The entrypoint's temporary initialization server listens only on its Unix socket.
  & docker exec $unitContainer pg_isready -h 127.0.0.1 -U postgres *> $null
  if($LASTEXITCODE -eq 0){$unitReady=$true;break}
  Start-Sleep -Seconds 1
 }
 if(-not $unitReady){throw 'Dedicated unit PostgreSQL did not become ready.'}
 foreach($owner in 'assessment','progress') {
  Invoke-Final "$owner-test-database" 'docker' @('exec',$unitContainer,'createdb','-U','postgres',"${owner}_test")
 }
 Invoke-Final 'contracts' $Python @('scripts/check-contracts.py')
 Invoke-Final 'event-contract' $Python @('scripts/check-huy-contracts.py')
 Invoke-Final 'layout' $Python @('scripts/check-service-layout.py')
 Invoke-Final 'tooling' $Python @('-m','unittest','discover','-s','scripts/tests','-v')
 $liveOrigin=$env:FRONTEND_ORIGIN
 try {
  Remove-Item Env:FRONTEND_ORIGIN -ErrorAction SilentlyContinue
  Invoke-Final 'root-maven' "$finalRoot/mvnw.cmd" @('-B','verify')
  foreach($owner in 'assessment','progress') {
   $passwordVariable=$owner.ToUpperInvariant()+'_TEST_DB_PASSWORD'
   $stackPassword=[Environment]::GetEnvironmentVariable($passwordVariable,'Process')
   try {
    [Environment]::SetEnvironmentVariable($passwordVariable,[IO.File]::ReadAllText($unitSecret).Trim(),'Process')
    Invoke-Final "$owner-maven" "$finalRoot/mvnw.cmd" @('-B','-f',"backend/services/$owner-service/pom.xml","-D$owner.test.jdbc-url=jdbc:postgresql://127.0.0.1:${TestPostgresPort}/${owner}_test","-D$owner.test.db-user=postgres",'verify')
   } finally { [Environment]::SetEnvironmentVariable($passwordVariable,$stackPassword,'Process') }
  }
 } finally {$env:FRONTEND_ORIGIN=$liveOrigin}
 Push-Location frontend
 try {
  Invoke-Final 'npm-ci' 'npm.cmd' @('ci','--no-audit','--no-fund')
  Invoke-Final 'frontend-check' 'npm.cmd' @('run','check')
 } finally {Pop-Location}
 Invoke-Final 'compose-config' 'docker' @('compose','config','--quiet')
 Invoke-Final 'images' 'docker' @('compose','build','user','content','api','assessment-live','progress-live','frontend')
 Invoke-Final 'start' 'docker' @('compose','up','-d','--no-build','--wait','user','content','api','assessment-live','progress-live','frontend')
 & "$PSScriptRoot/bootstrap-admin.ps1" -Email admin@example.com *> (Join-Path $reportPath 'bootstrap.log')
 & "$PSScriptRoot/seed-content.ps1" *> (Join-Path $reportPath 'seed.log')
 $state=Join-Path $reportPath 'state.credentials.json'
 Invoke-Final 'core-live' $Python @('scripts/verify-final-live.py','--state',$state,'--report',(Join-Path $reportPath 'core.json'))
 Invoke-Final 'precision-live' $Python @('scripts/verify-final-precision.py','--report',(Join-Path $reportPath 'precision.json'))
 Push-Location frontend
 $env:FINAL_BROWSER_REPORT=Join-Path $reportPath 'browser/report.json'
 $env:FINAL_BROWSER_OUTPUT=Join-Path $reportPath 'browser/results'
 try {Invoke-Final 'browser-live' 'node' @('node_modules/@playwright/test/cli.js','test','--config','playwright.final.config.ts')}
 finally {Pop-Location;Remove-Item Env:FINAL_BROWSER_REPORT,Env:FINAL_BROWSER_OUTPUT -ErrorAction SilentlyContinue}
 Invoke-Final 'faults-live' $Python @('scripts/verify-final-faults.py','--state',$state,'--report',(Join-Path $reportPath 'faults.json'))
 Invoke-Final 'dlt-backcheck-live' $Python @('scripts/verify-final-faults.py','--phase','dlt-retry','--report',(Join-Path $reportPath 'dlt-backcheck.json'))
 if(Test-Path scripts/verify-final-extra.py) {
  $probeClasses=Join-Path $finalRoot '.tools/backlog/probe-classes'
  New-Item -ItemType Directory -Force $probeClasses | Out-Null
  $probeDependencies=Join-Path $finalRoot '.tools/backlog/user-classpath.txt'
  Invoke-Final 'probe-dependencies' "$finalRoot/mvnw.cmd" @('-B','-f','backend/services/user-service/pom.xml','dependency:build-classpath',"-Dmdep.outputFile=$probeDependencies")
  $probeClasspath=(Join-Path $finalRoot 'backend/services/user-service/target/classes')+';'+([IO.File]::ReadAllText($probeDependencies).Trim())
  Invoke-Final 'probe-compile' (Join-Path $env:JAVA_HOME 'bin/javac.exe') @('-cp',$probeClasspath,'-d',$probeClasses,'scripts/OwnerSourceProbe.java')
  Invoke-Final 'extra-live' $Python @('scripts/verify-final-extra.py','--state',$state,'--report',(Join-Path $reportPath 'extra.json'))
 }
 Invoke-Final 'operations-live' $Python @('scripts/verify-final-operations.py','--report',(Join-Path $reportPath 'operations.json'))
 # Return to the same release images with the TEST crash synchronization disabled.
 . "$PSScriptRoot/final-env.ps1" -Project $Project -ImageTag $ImageTag -SubnetPrefix $SubnetPrefix
 Invoke-Final 'normal-runtime' 'docker' @('compose','up','-d','--no-build','--wait','user','content','api','assessment-live','progress-live','frontend')
 Invoke-Final 'demo-seed-first' 'pwsh' @('-NoProfile','-File','scripts/seed-khoa-demo.ps1','-Project',$Project)
 $fixturePath=Join-Path $finalRoot ".tools/$Project-fixture.json"
 $fixtureBefore=(Get-FileHash -LiteralPath $fixturePath).Hash
 Invoke-Final 'demo-seed-second' 'pwsh' @('-NoProfile','-File','scripts/seed-khoa-demo.ps1','-Project',$Project)
 if((Get-FileHash -LiteralPath $fixturePath).Hash -ne $fixtureBefore){throw 'Repeated seed changed fixture IDs.'}
 if((& git rev-parse HEAD).Trim() -ne $sourceSha -or @(& git status --porcelain).Count){throw 'Source changed during acceptance.'}
 $imageOutput=& docker compose images --format json
 if($LASTEXITCODE -ne 0){throw 'Image evidence collection failed.'}
 $imageIds=@($imageOutput | ConvertFrom-Json | Select-Object Repository,Tag,ID)
 if($imageIds.Count -lt 6 -or @($imageIds | Where-Object {-not $_.ID}).Count){throw 'Image evidence is incomplete.'}
 foreach($repository in 'group7-user-service','group7-learning-content-service','group7-api-gateway','group7-assessment-service','group7-progress-service','group7-frontend') {
  if(-not @($imageIds | Where-Object {$_.Repository -eq $repository -and $_.Tag -eq $ImageTag -and $_.ID}).Count){throw "Missing release image: $repository"}
 }
 @{status='PASS';sourceSha=$sourceSha;treeSha=$sourceTree;project=$Project;images=$imageIds;serviceTests='PostgreSQL17 dedicated databases; boot/wiring tests retain explicit H2';finishedAt=[DateTimeOffset]::Now.ToString('o');reportDirectory=$ReportDirectory} |
  ConvertTo-Json | Set-Content -LiteralPath (Join-Path $reportPath 'result.json') -Encoding utf8
 Write-Host "Final acceptance PASS. Raw credentials/logs remain in $ReportDirectory; publish sanitized evidence only."
} finally {Pop-Location}
