# Dot-source before operating the selected isolated final TEST/demo stack.
param(
 [string]$Project='khoa-backlog-demo-final2-20261208',
 [string]$ImageTag='final-20261208',
 [string]$SubnetPrefix='10.243',
 [switch]$Faults
)
$finalRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
. "$PSScriptRoot/khoa-backlog-env.ps1" -HuySourceRoot $finalRoot -Project $Project -ImageTag $ImageTag
$env:DEMO_SUBNET_PREFIX=$SubnetPrefix
$env:COMPOSE_FILE += ';'+(Join-Path $finalRoot 'infra/kafka/compose.yaml')+';'+(Join-Path $finalRoot 'infra/compose.khoa-local-demo.yaml')
if ($Faults) {
 New-Item -ItemType Directory -Force (Join-Path $finalRoot '.tools/final-faults') | Out-Null
 $env:COMPOSE_FILE += ';'+(Join-Path $finalRoot 'infra/compose.final-faults.yaml')
}
$env:COMPOSE_PARALLEL_LIMIT='1'
$env:ALLOW_TEST_FAULT_INJECTION='1'
$env:PYTHONUTF8='1'
$env:FINAL_STACK_ROOT=$finalRoot
