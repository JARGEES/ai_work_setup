#!/usr/bin/env sh
# ai - workspace engine wrapper (bash/zsh/Git Bash). Ensures Node >= 22 (via fnm if present).
root="$(cd "$(dirname "$0")" && pwd)"
major() { node --version 2>/dev/null | sed -E 's/^v([0-9]+).*/\1/'; }
if [ "$(major)" -lt 22 ] 2>/dev/null; then
  if command -v fnm >/dev/null 2>&1; then eval "$(fnm env --shell bash)"; fnm use 22 --silent-if-unchanged >/dev/null 2>&1 || true; fi
fi
if [ "$(major)" -lt 22 ] 2>/dev/null; then echo "Node >= 22 required (found $(node --version 2>/dev/null)). Install: fnm install 22 && fnm default 22" >&2; exit 1; fi
exec node "$root/engine/ai.mjs" "$@"
