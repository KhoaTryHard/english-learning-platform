#requires -Version 7.0
param(
 [Parameter(Mandatory=$true)][ValidatePattern('^khoa-backlog-demo-[a-z0-9-]+$')][string]$Project,
 [Parameter(Mandatory=$true)][ValidatePattern('^10\.\d{1,3}$')][string]$SubnetPrefix,
 [string]$ImageTag='final-local',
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
 $existing=@(& docker ps -aq --filter "label=com.docker.compose.project=$Project")
 if($LASTEXITCODE -ne 0){throw 'Docker Engine must be running.'}
 if($existing.Count){throw 'Full acceptance requires a new TEST project. Existing data is preserved; choose another project and non-overlapping subnet.'}
 New-Item -ItemType Directory -Path $reportPath | Out-Null
 . "$PSScriptRoot/final-env.ps1" -Project $Project -ImageTag $ImageTag -SubnetPrefix $SubnetPrefix -Faults
 & "$PSScriptRoot/protect-test-secrets.ps1"
 Invoke-Final 'contracts' $Python @('scripts/check-contracts.py')
 Invoke-Final 'event-contract' $Python @('scripts/check-huy-contracts.py')
 Invoke-Final 'layout' $Python @('scripts/check-service-layout.py')
 Invoke-Final 'tooling' $Python @('-m','unittest','discover','-s','scripts/tests','-v')
 $liveOrigin=$env:FRONTEND_ORIGIN
 try {
  Remove-Item Env:FRONTEND_ORIGIN -ErrorAction SilentlyContinue
  Invoke-Final 'root-maven' "$finalRoot/mvnw.cmd" @('-B','verify')
  foreach($owner in 'assessment','progress') {
   Invoke-Final "$owner-maven" "$finalRoot/mvnw.cmd" @('-B','-f',"backend/services/$owner-service/pom.xml",'verify')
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
 try {Invoke-Final 'browser-live' 'node' @('node_modules/@playwright/test/cli.js','test','--config','playwright.final.config.ts')}
 finally {Pop-Location}
 Invoke-Final 'faults-live' $Python @('scripts/verify-final-faults.py','--state',$state,'--report',(Join-Path $reportPath 'faults.json'))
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
 @{status='PASS';sourceSha=(& git rev-parse HEAD).Trim();project=$Project;finishedAt=[DateTimeOffset]::Now.ToString('o');reportDirectory=$ReportDirectory} |
  ConvertTo-Json | Set-Content -LiteralPath (Join-Path $reportPath 'result.json') -Encoding utf8
 Write-Host "Final acceptance PASS. Raw credentials/logs remain in $ReportDirectory; publish sanitized evidence only."
} finally {Pop-Location}
