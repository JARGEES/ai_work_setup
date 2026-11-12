#!/usr/bin/env bash
# New-machine bootstrap (macOS / Linux / WSL). Run from anywhere:
#   curl -fsSL https://raw.githubusercontent.com/JARGEES/ai_work_setup/main/bootstrap/install.sh | AI_REPO=https://github.com/JARGEES/ai_work_setup.git bash
# or, if the repo is already cloned:  ~/ai/bootstrap/install.sh
#
# Ensures git + Node 22 (fnm), clones/updates ~/ai, adds the secrets loader + `ai` alias to your shell profile,
# then runs `ai setup`. Never installs an AI tool for you.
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

if ! grep -q 'ai/local/secrets.env' "$RC" 2>/dev/null; then
  cat >> "$RC" <<'EOF'

# ai workspace: load machine secrets as environment variables + `ai` alias
if [ -f "$HOME/ai/local/secrets.env" ]; then set -a; . "$HOME/ai/local/secrets.env"; set +a; fi
alias ai="$HOME/ai/ai.sh"
EOF
  echo "added secrets loader + 'ai' alias to $RC"
fi

# A real command on PATH, so it also works outside this shell's aliases
step "ai command"
chmod +x "$DEST/bin/ai" 2>/dev/null || true
grep -q 'ai/bin' "$RC" 2>/dev/null || { printf '\n# ai workspace command\nexport PATH="$HOME/ai/bin:$PATH"\n' >> "$RC"; echo "added ~/ai/bin to PATH in $RC"; }

# everything that is not shell-specific: pinned rulesync, local/ files, sync, verify, missing tools
step "ai setup"
"$DEST/ai.sh" setup
printf '\n\033[32mDone. Open a new shell so the profile changes take effect.\033[0m\n'
