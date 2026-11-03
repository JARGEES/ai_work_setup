#!/usr/bin/env bash
# New-machine bootstrap (macOS / Linux / WSL). Run from anywhere:
#   curl -fsSL https://raw.githubusercontent.com/JARGEES/ai_work_setup/main/bootstrap/install.sh | AI_REPO=https://github.com/JARGEES/ai_work_setup.git bash
# or, if the repo is already cloned:  ~/ai/bootstrap/install.sh
#
# Ensures git + Node 22 (fnm) + rulesync, clones/updates ~/ai, creates local/ files, runs `ai sync`,
# lists missing harness CLIs with install commands, runs `ai verify`. Never installs a harness for you.
set -euo pipefail
REPO="${AI_REPO:-}"
DEST="${AI_DEST:-$HOME/ai}"
step() { printf '\n\033[36m== %s\033[0m\n' "$1"; }
has() { command -v "$1" >/dev/null 2>&1; }

step "git"
has git || { echo "install git first (xcode-select --install / apt install git)"; exit 1; }
git --version

step "Node >= 22 (fnm)"
if ! has fnm; then curl -fsSL https://fnm.vercel.app/install | bash -s -- --skip-shell; export PATH="$HOME/.local/share/fnm:$HOME/.fnm:$PATH"; fi
eval "$(fnm env --shell bash)"
fnm install 22 >/dev/null 2>&1 || true
fnm default 22 >/dev/null
fnm use 22 >/dev/null
node --version
RC="$HOME/.bashrc"; [ -n "${ZSH_VERSION:-}" ] || [ "$(basename "${SHELL:-}")" = "zsh" ] && RC="$HOME/.zshrc"
grep -q 'fnm env' "$RC" 2>/dev/null || { printf '\n# fnm (Node version manager)\neval "$(fnm env --use-on-cd --shell %s)"\n' "$(basename "$RC" | sed 's/^\.//; s/rc$//')" >> "$RC"; echo "added fnm to $RC"; }

step "workspace repo -> $DEST"
if [ -f "$DEST/engine/ai.mjs" ]; then git -C "$DEST" pull --ff-only
elif [ -n "$REPO" ]; then git clone "$REPO" "$DEST"
else echo "No workspace at $DEST and AI_REPO not set. Re-run with AI_REPO=https://github.com/JARGEES/ai_work_setup.git"; exit 1; fi
chmod +x "$DEST/ai.sh" "$DEST/bootstrap/install.sh" 2>/dev/null || true

# after the clone: the workspace pins the rulesync version in engine/config.json
step "rulesync"
WANT="$(cd "$DEST" && node -p "require('./engine/config.json').rulesync")"
[ "$(rulesync --version 2>/dev/null)" = "$WANT" ] || npm install -g "rulesync@$WANT" >/dev/null
rulesync --version

step "local/ (machine-only files)"
mkdir -p "$DEST/local"
[ -f "$DEST/local/secrets.env" ] || { cp "$DEST/bootstrap/secrets.example.env" "$DEST/local/secrets.env"; printf '\033[33mcreated local/secrets.env - fill in values\033[0m\n'; }
[ -f "$DEST/local/machine.jsonc" ] || printf '{\n  // harnesses to sync on this machine; empty = all five\n  "name": "%s",\n  "os": "%s",\n  "harnesses": []\n}\n' "$(hostname | tr 'A-Z' 'a-z')" "$(uname -s | tr 'A-Z' 'a-z')" > "$DEST/local/machine.jsonc"
if ! grep -q 'ai/local/secrets.env' "$RC" 2>/dev/null; then
  cat >> "$RC" <<'EOF'

# ai workspace: load machine secrets as environment variables + `ai` alias
if [ -f "$HOME/ai/local/secrets.env" ]; then set -a; . "$HOME/ai/local/secrets.env"; set +a; fi
alias ai="$HOME/ai/ai.sh"
EOF
  echo "added secrets loader + 'ai' alias to $RC"
fi

step "ai sync"
"$DEST/ai.sh" sync

step "harness CLIs"
check() { if has "$2"; then printf '  \033[32m%-8s installed\033[0m\n' "$1"; else printf '  \033[33m%-8s missing  -> %s\033[0m\n' "$1" "$3"; fi; }
check claude  claude  "npm install -g @anthropic-ai/claude-code"
check codex   codex   "npm install -g @openai/codex"
check gemini  agy     "curl -fsSL https://antigravity.google/cli/install.sh | bash   (Antigravity CLI; the desktop app is a separate download)"
check copilot copilot "npm install -g @github/copilot"
check cursor  cursor  "https://cursor.com/download"
echo "Install the ones you use, log in to each, then re-run: ai sync"

step "verify"
"$DEST/ai.sh" verify
printf '\n\033[32mDone. Open a new shell so the profile changes take effect.\033[0m\n'
