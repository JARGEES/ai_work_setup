# New-machine bootstrap (Windows). The repo is private, so clone it first, then run this from the clone:
#   git clone https://github.com/JARGEES/ai_work_setup.git "$HOME\ai"
#   powershell -ExecutionPolicy Bypass -File "$HOME\ai\bootstrap\install.ps1"
#
# What it does: ensures git + Node 22 (via fnm) + rulesync, clones or updates ~/ai, creates local/
# files, runs `ai sync`, prints which harness CLIs are missing and how to install them, then `ai verify`.
# It never installs a harness CLI for you - each one has its own login flow you should see.
param(
  [string]$Repo = $env:AI_REPO,          # e.g. https://github.com/JARGEES/ai_work_setup.git  (only needed for a fresh clone)
  [string]$Dest = (Join-Path $HOME "ai")
)
$ErrorActionPreference = "Stop"
function Step($m) { Write-Host "`n== $m" -ForegroundColor Cyan }
function Has($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }

Step "git"
if (-not (Has git)) { winget install --id Git.Git -e --silent; $env:PATH = [Environment]::GetEnvironmentVariable("PATH","Machine") + ";" + [Environment]::GetEnvironmentVariable("PATH","User") }
git --version

Step "Node >= 22 (fnm)"
if (-not (Has fnm)) { winget install --id Schniz.fnm -e --silent; $env:PATH = [Environment]::GetEnvironmentVariable("PATH","Machine") + ";" + [Environment]::GetEnvironmentVariable("PATH","User") }
fnm env --use-on-cd --shell power-shell | Out-String | Invoke-Expression
# Windows PowerShell 5.1 turns redirected native stderr into a terminating error under "Stop", and fnm warns on stderr (e.g. "already installed"), so redirect inside a Continue scope.
& { $ErrorActionPreference = "Continue"; fnm install 22 2>&1 | Out-Null }
if ($LASTEXITCODE -ne 0) { throw "fnm install 22 failed (exit $LASTEXITCODE)" }
fnm default 22 | Out-Null
fnm use 22 | Out-Null
node --version
# A fresh Windows account has no profile folder yet, and Add-Content will not create it.
New-Item -ItemType Directory -Force (Split-Path $PROFILE) | Out-Null
if (-not (Select-String -InputObject (Get-Content $PROFILE -ErrorAction SilentlyContinue | Out-String) -Pattern "fnm env" -Quiet)) {
  Add-Content $PROFILE "`n# fnm (Node version manager)`nfnm env --use-on-cd --shell power-shell | Out-String | Invoke-Expression"
  Write-Host "added fnm to $PROFILE"
}

Step "workspace repo -> $Dest"
if (Test-Path (Join-Path $Dest "engine\ai.mjs")) { git -C $Dest pull --ff-only }
elseif ($Repo) { git clone $Repo $Dest }
else { throw "No workspace at $Dest and no repo URL given. Re-run with -Repo https://github.com/JARGEES/ai_work_setup.git (or set AI_REPO)." }

# after the clone: the workspace pins the rulesync version in engine/config.json
Step "rulesync"
$want = (Get-Content (Join-Path $Dest "engine\config.json") -Raw | ConvertFrom-Json).rulesync
$have = if (Has rulesync) { rulesync --version } else { "" }
if ($have -ne $want) { npm install -g "rulesync@$want" | Out-Null }
rulesync --version

Step "local/ (machine-only files)"
$local = Join-Path $Dest "local"
New-Item -ItemType Directory -Force $local | Out-Null
if (-not (Test-Path "$local\secrets.env")) { Copy-Item "$Dest\bootstrap\secrets.example.env" "$local\secrets.env"; Write-Host "created local/secrets.env - fill in values" -ForegroundColor Yellow }
if (-not (Test-Path "$local\machine.jsonc")) {
  $name = $env:COMPUTERNAME.ToLower()
  Set-Content "$local\machine.jsonc" "{`n  // harnesses to sync on this machine; empty = all five`n  `"name`": `"$name`",`n  `"os`": `"windows`",`n  `"harnesses`": []`n}`n" -Encoding utf8
  Write-Host "created local/machine.jsonc"
}
# load secrets in the PowerShell profile
if (-not (Select-String -InputObject (Get-Content $PROFILE -ErrorAction SilentlyContinue | Out-String) -Pattern "ai/local/secrets.env" -Quiet)) {
  Add-Content $PROFILE @"

# ai workspace: load machine secrets as environment variables
Get-Content "`$HOME/ai/local/secrets.env" -ErrorAction SilentlyContinue | ForEach-Object { if (`$_ -match '^\s*([A-Z0-9_]+)=(.*)$' -and `$matches[2]) { [Environment]::SetEnvironmentVariable(`$matches[1], `$matches[2]) } }
Set-Alias ai "`$HOME/ai/ai.ps1"
"@
  Write-Host "added secrets loader + 'ai' alias to $PROFILE"
}

Step "ai sync"
& "$Dest\ai.ps1" sync

Step "harness CLIs"
$cli = @(
  @{ name = "claude";  cmd = "claude";  install = "npm install -g @anthropic-ai/claude-code   (or the Claude desktop app)" },
  @{ name = "codex";   cmd = "codex";   install = "npm install -g @openai/codex" },
  @{ name = "gemini";  cmd = "agy";     install = "irm https://antigravity.google/cli/install.ps1 | iex   (Antigravity CLI, agy; the desktop app is a separate download)" },
  @{ name = "copilot"; cmd = "copilot"; install = "npm install -g @github/copilot   (or the VS Code extension)" },
  @{ name = "cursor";  cmd = "cursor";  install = "https://cursor.com/download" }
)
foreach ($h in $cli) { if (Has $h.cmd) { Write-Host ("  {0,-8} installed" -f $h.name) -ForegroundColor Green } else { Write-Host ("  {0,-8} missing  -> {1}" -f $h.name, $h.install) -ForegroundColor Yellow } }
Write-Host "Install the ones you use, log in to each, then re-run: ai sync"

Step "verify"
& "$Dest\ai.ps1" verify
Write-Host "`nDone. Open a new shell so the profile changes take effect." -ForegroundColor Green
