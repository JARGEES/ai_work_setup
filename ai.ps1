# ai - workspace engine wrapper (Windows PowerShell / pwsh)
# Ensures Node >= 22 (via fnm if installed), then runs engine/ai.mjs with all arguments.
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
function NodeMajor { try { [int]((node --version) -replace '^v(\d+).*', '$1') } catch { 0 } }
if ((NodeMajor) -lt 22) {
  if (Get-Command fnm -ErrorAction SilentlyContinue) { fnm env --use-on-cd --shell power-shell | Out-String | Invoke-Expression; fnm use 22 --silent-if-unchanged 2>$null }
}
if ((NodeMajor) -lt 22) { Write-Error "Node >= 22 required (found $(node --version)). Install: fnm install 22 && fnm default 22"; exit 1 }
& node "$root\engine\ai.mjs" @args
exit $LASTEXITCODE
