# New-machine setup (Windows). The repo is private, so clone it anywhere, then run setup.cmd from the clone (see README).
# Safe to run again. It ensures system-wide Node, links ~/ai to the clone, puts the `ai` command on PATH, loads secrets
# in PowerShell, then runs `ai setup`. It never installs an AI tool for you - each one has its own login flow you should see.
$ErrorActionPreference = "Stop"
function Step($m) { Write-Host "`n== $m" -ForegroundColor Cyan }
function RefreshPath { $env:PATH = [Environment]::GetEnvironmentVariable("PATH","Machine") + ";" + [Environment]::GetEnvironmentVariable("PATH","User") }
function NodeMajor { try { [int]((node --version) -replace '^v(\d+).*', '$1') } catch { 0 } }

$Dest = Split-Path $PSScriptRoot -Parent

# System-wide, not fnm: agent apps run hooks with plain `node`, and bin\ai.cmd has no shell profile to activate fnm from.
Step "Node >= 22"
if ((NodeMajor) -lt 22) {
  winget install --id OpenJS.NodeJS.LTS -e --silent --accept-source-agreements --accept-package-agreements
  RefreshPath
}
if ((NodeMajor) -lt 22) { throw "Node 22 or newer is needed and could not be installed. Install it from https://nodejs.org, then run setup.cmd again." }
node --version

# Profile lines and docs expect ~/ai; the clone can live anywhere.
Step "workspace -> $Dest"
$link = Join-Path $HOME "ai"
if (-not (Test-Path $link)) {
  New-Item -ItemType Junction -Path $link -Target $Dest | Out-Null
  Write-Host "linked $link to $Dest"
} elseif ($link -ne $Dest -and "$((Get-Item $link).Target)".TrimEnd("\") -ne $Dest) {
  Write-Warning "$link is something else, so secrets will not load from this clone. Move it away and run setup.cmd again, or clone to $link."
}
# Windows PowerShell 5.1 turns redirected native stderr into a terminating error under "Stop", so redirect inside a Continue scope.
& { $ErrorActionPreference = "Continue"; git -C $Dest rev-parse --abbrev-ref "@{u}" 2>&1 | Out-Null }
if ($LASTEXITCODE -eq 0) { git -C $Dest pull --ff-only }

# Both PowerShell versions, which read different profiles. A fresh account has no profile folder, and Add-Content will not create it.
Step "secrets loader"
$documents = [Environment]::GetFolderPath("MyDocuments")
foreach ($file in "$documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1", "$documents\PowerShell\Microsoft.PowerShell_profile.ps1") {
  New-Item -ItemType Directory -Force (Split-Path $file) | Out-Null
  if (-not (Select-String -InputObject (Get-Content $file -ErrorAction SilentlyContinue | Out-String) -Pattern "ai/local/secrets.env" -Quiet)) {
    Add-Content $file @"

# ai workspace: load machine secrets as environment variables
Get-Content "`$HOME/ai/local/secrets.env" -ErrorAction SilentlyContinue | ForEach-Object { if (`$_ -match '^\s*([A-Z0-9_]+)=(.*)$' -and `$matches[2]) { [Environment]::SetEnvironmentVariable(`$matches[1], `$matches[2]) } }
"@
    Write-Host "added secrets loader to $file"
  }
}
if ((Get-ExecutionPolicy -Scope CurrentUser) -in "Restricted", "Undefined" -and (Get-ExecutionPolicy -Scope LocalMachine) -in "Restricted", "Undefined") {
  Write-Warning "PowerShell blocks scripts here, so the secrets loader will not run and MCP servers that need tokens stay disconnected. To allow your own local scripts: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned"
}

# A real command on the user PATH: an alias only exists in one PowerShell's profile and fails when scripts are blocked.
Step "ai command"
$bin = Join-Path $Dest "bin"
$userPath = [Environment]::GetEnvironmentVariable("PATH", "User")
if (($userPath -split ";") -notcontains $bin) {
  [Environment]::SetEnvironmentVariable("PATH", (("$userPath".TrimEnd(";"), $bin | Where-Object { $_ }) -join ";"), "User")
  Write-Host "added $bin to your PATH"
}
if (($env:PATH -split ";") -notcontains $bin) { $env:PATH = "$env:PATH;$bin" }

# everything that is not shell-specific: pinned rulesync, local/ files, sync, Codex sandbox, verify, missing tools
Step "ai setup"
& "$bin\ai.cmd" setup

Write-Host "`nAlmost done. What only you can do:" -ForegroundColor Green
Write-Host "  1. Fill in $Dest\local\secrets.env"
Write-Host "  2. Open a new terminal (restart any editor), install and log in to the tools you use (ai tools lists them)"
Write-Host "  3. Run: ai setup"
Write-Host "  4. Run: ai live-check"
