# Dot-source before operating the selected isolated final TEST/demo stack.
param(
 [string]$Project='khoa-backlog-demo-final2-20261208',
 [string]$ImageTag='final-20261208',
 [string]$SubnetPrefix='10.243',
 [switch]$Faults,
 [ValidateRange(0,47453)][int]$PortOffset=0
)
$finalRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
. "$PSScriptRoot/khoa-backlog-env.ps1" -HuySourceRoot $finalRoot -Project $Project -ImageTag $ImageTag
$env:DEMO_SUBNET_PREFIX=$SubnetPrefix
$env:TEST_PORT_OFFSET="$PortOffset"
$env:GATEWAY_PORT="$(18080+$PortOffset)"
$env:GATEWAY_URL="http://127.0.0.1:$env:GATEWAY_PORT"
$env:FRONTEND_ORIGIN="http://127.0.0.1:$(5173+$PortOffset)"
$env:TEST_USER_PORT="$(18081+$PortOffset)"
$env:TEST_CONTENT_PORT="$(18082+$PortOffset)"
$env:TEST_ASSESSMENT_PORT="$(8090+$PortOffset)"
$env:TEST_PROGRESS_PORT="$(8091+$PortOffset)"
$env:TEST_FRONTEND_PORT="$(5173+$PortOffset)"
$env:COMPOSE_FILE += ';'+(Join-Path $finalRoot 'infra/kafka/compose.yaml')+';'+(Join-Path $finalRoot 'infra/compose.khoa-local-demo.yaml')
if ($Faults) {
 New-Item -ItemType Directory -Force (Join-Path $finalRoot '.tools/final-faults') | Out-Null
 $env:COMPOSE_FILE += ';'+(Join-Path $finalRoot 'infra/compose.final-faults.yaml')
}
$env:COMPOSE_PARALLEL_LIMIT='1'
$env:ALLOW_TEST_FAULT_INJECTION='1'
$env:PYTHONUTF8='1'
$env:FINAL_STACK_ROOT=$finalRoot
