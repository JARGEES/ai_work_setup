# New-machine bootstrap (Windows). The repo is private, so clone it first, then run this from the clone:
#   git clone https://github.com/JARGEES/ai_work_setup.git "$HOME\ai"
#   powershell -ExecutionPolicy Bypass -File "$HOME\ai\bootstrap\install.ps1"
#
# What it does: ensures git + Node 22 (via fnm), clones or updates ~/ai, adds the secrets loader and `ai` alias to
# your profile, then runs `ai setup`. It never installs an AI tool for you - each one has its own login flow you should see.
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

# load secrets in the PowerShell profile
if (-not (Select-String -InputObject (Get-Content $PROFILE -ErrorAction SilentlyContinue | Out-String) -Pattern "ai/local/secrets.env" -Quiet)) {
  Add-Content $PROFILE @"

# ai workspace: load machine secrets as environment variables
Get-Content "`$HOME/ai/local/secrets.env" -ErrorAction SilentlyContinue | ForEach-Object { if (`$_ -match '^\s*([A-Z0-9_]+)=(.*)$' -and `$matches[2]) { [Environment]::SetEnvironmentVariable(`$matches[1], `$matches[2]) } }
Set-Alias ai "`$HOME/ai/ai.ps1"
"@
  Write-Host "added secrets loader + 'ai' alias to $PROFILE"
}

# A real command on the user PATH: an alias only exists in one PowerShell's profile and fails when scripts are blocked.
Step "ai command"
$bin = Join-Path $Dest "bin"
$userPath = [Environment]::GetEnvironmentVariable("PATH", "User")
if (($userPath -split ";") -notcontains $bin) {
  [Environment]::SetEnvironmentVariable("PATH", (("$userPath".TrimEnd(";"), $bin | Where-Object { $_ }) -join ";"), "User")
  Write-Host "added $bin to your PATH - open a new terminal, and restart any editor, to pick it up"
}
if (($env:PATH -split ";") -notcontains $bin) { $env:PATH = "$env:PATH;$bin" }

# everything that is not shell-specific: pinned rulesync, local/ files, sync, Codex sandbox, verify, missing tools
Step "ai setup"
& "$Dest\ai.ps1" setup
Write-Host "`nDone. Open a new shell so the profile changes take effect." -ForegroundColor Green
