# HANDOFF
updated: 2026-11-03T18:00:00+02:00   by: Claude Code (claude-opus-5-5)   branch: feat/verify-parity   head: see `git log -1`

## Goal
The whole workspace - rules, skills, commands (shape/design/plan/...), subagents, hooks, MCP, permissions, profiles, library items such as the REA pack, council - must work the same in every AI tool and surface (Claude Code CLI and desktop, Codex CLI/desktop/IDE, Antigravity CLI and desktop, Copilot CLI and VS Code, Cursor) on every machine, independent of the model behind it. Where a tool has no equivalent, `ai verify` names the gap. End state: one command (`ai connect`, planned) run from any terminal in a project connects every installed tool, then `/resume` (`$resume` in Codex) continues the task.

## Status
Plan agreed with the user 2026-11-03 (9 steps); steps 1-5 done on the DanielMi station:
1. Codex fix merged: `fix/verify-codex-sandbox` -> `main` (2943fd1) -> `feat/rea-pack` (81a4a3e); synced. Codex startup check in verify; every command staged as a skill for Codex (`$plan`, `$resume`, ...). Not pushed: `git fetch` failed with "Empty reply from server".
2. `ai verify` parity check (16e51ee) - done: regenerates each feature into a throwaway home, compares every file with the real home per tool x feature, lists every part rulesync skipped, exits 1 on a stale file or a failed startup check. Live run: 0 stale, 12 gaps, ~33 s.
3. rulesync pinned to 43.5.0 in `engine/config.json` (37d57e4) - done: engine refuses another version; installers (after the clone) and CI install the pinned one. Output of 32.0.0 vs 43.5.0 diffed on scratch homes first: same 146 files; 43.5.0 adds Copilot's guard/slop hooks and fixes Antigravity hook and MCP formats. Installed globally on DanielMi.
4. Antigravity desktop (`antigravity-ide`) is a target (acd9c2a) - done: it now gets `~/.gemini/config/skills`.
5. Commands as skills for Copilot too (d37424d) - done, global scope only: `["codexcli","copilot","copilotcli"]`; projects keep Copilot's real command files.
6. Portable hooks per tool - not started.
7. Profiles and REA in every tool (`ai regen` on a test project, check each tool's project files) - not started.
8. `ai connect` - not started.
9. README and `docs/` - not started; `docs/` still describes the old verify table.
- `feat/verify-parity` (steps 2-5) is not merged into `main` or `feat/rea-pack`, and nothing is pushed. `feat/rea-pack` (REA profile, 8a09040 + aa8e3bd) is still not merged into `main`; `feat/verify-parity` was branched from it.
- DanielMi station (`rdwrazure-gvjav`): `$HOME\ai` is a junction to `C:\personal\ai_work_setup`; codex-cli 0.166.0 runs with a hand-added `[windows] sandbox = "elevated"` in `~/.codex/config.toml` (backup `config.toml.bak-2026-11-03`); rulesync 43.5.0 global; `local/secrets.env` exists. A worktree of `main` sits at `C:\personal\ai_work_setup-verify` (can be removed).
- `C:\personal\BreakingNewsGlobal` has only `ai/rulesync/rules/project.md`; `ai regen` has never run there, so no tool sees its project rules.
- Older items unchanged: learn-style never run on a real session; caliper eval never run against a model; second machine not set up.

## Decisions
- verify derives the parity table from rulesync itself (generate per feature into a temp HOME, compare), not from a hand list of files - a list goes stale with every tool change, which is how verify missed both Codex failures. Only path prefix -> tool (`HARNESS_DIRS`) and tool display names (`HARNESS_LABELS`) are hand-kept.
- rulesync `--global` ignores `--output-roots`, so verify and tests point HOME/USERPROFILE at a temp folder.
- A second pass regenerates on top of copies of the live files so files rulesync merges into (settings.json, config.toml) compare exactly.
- Pin 43.5.0 although it was released the same day: rulesync ships a major every 1-2 days (32 -> 43.5 in 3 weeks) and 43.5.0 is the release validated against codex 0.166.0. Change the pin only after diffing output on a scratch home.
- Commands become skills (`disable-model-invocation: true` -> Codex `allow_implicit_invocation: false`) for tools without commands; a command named like a skill is skipped (the skill covers it). Rejected: rulesync `--simulate-commands` (prompt text like `s/plan`, not real entries).
- Codex on Windows keeps deny-read rules and uses the elevated sandbox (user's choice 2026-11-03); the key is per machine, `ai sync` keeps it. Writing it from the engine for `"os": "windows"` was offered, not requested.
- The startup check reads config only and never launches a tool - `codex sandbox -- cmd /c echo` hung 90 s+ on the elevated setup's admin prompt. No "running as administrator" check: verify's shell says nothing about the shell Codex starts from.
- Earlier decisions (aislop wrapping, telemetry off, CI scope, caliper in `evals/`, `~/ai` junction, BOM in `stripJsonc`, learn-style scopes, `60-style-<lang>.md`) stand; see git history of this file.

## Tried & failed
- Codex commands in `~/.codex/prompts/*.md` (rulesync's codexcli commands output, still in 43.5.0) - codex-cli 0.166.0 does not list them; OpenAI docs mark custom prompts deprecated in favour of skills.
- `rulesync generate --global --output-roots <dir>` - writes into the real home, not `<dir>`.
- `node -p "require('$DEST/engine/config.json')"` in Git Bash on Windows - Windows node cannot resolve `/c/...`; `cd "$DEST"` first and require a relative path.
- Earlier entries (aislop `ci --include`, `irm | iex`, PS 5.1 fnm/Add-Content/BOM, escape characters through sed/Edit) still apply; see git history of this file.

## Open questions
- Push `main`, `feat/rea-pack` and `feat/verify-parity`? Needs a working network (fetch failed) and the user's yes. (blocks other stations getting steps 1-5)
- Merge `feat/rea-pack` into `main`? (blocks a clean merge of `feat/verify-parity`, which contains it)
- `feat/gemini-cli-target` (08fef76, unpushed): rulesync 43.5.0 has no Gemini CLI target any more (Antigravity CLI replaced it) - probably drop it. Not verified.

## Next steps
1. Step 6, portable hooks: find each tool's tool names for shell and file edits (Codex, Copilot, Cursor, Antigravity) and how rulesync 43.5.0 maps `matcher`; make `pre-tool-guard` and `aislop-check` fire in each; add a test per tool. Fix the Codex permission rules rulesync drops (`git branch -D*` etc. -> `git branch -D *`) - verify lists them under `gap codex permissions`.
2. Step 7: `ai init` a scratch project with the `reverse-engineering` profile; check REA's MCP server and skill land in every tool's project files.
3. Step 8: `ai connect` - pull, sync, regen (or offer init), verify, then print the resume command per tool.
4. Step 9: update README and `docs/` (verify table, pinned rulesync, Antigravity desktop, commands as skills).
5. In `C:\personal\BreakingNewsGlobal`: `ai regen`, review, commit.

## Verify
Run from `~/ai` with Node 22. All passed on 2026-11-03 at d37424d on the DanielMi station:
- `./ai.sh validate` - expected: `validate: ok (0 warning(s))`
- `node engine/ai.test.mjs` - expected: `all passed` (20 cases, ~4-5 min; needs rulesync 43.5.0 on PATH; the 4 Codex sandbox cases run on Windows only)
- `node core/hooks/pre-tool-guard.test.mjs` - expected: `all passed`
- `node core/hooks/aislop-check.test.mjs` - expected: `all passed`; needs aislop on PATH or `AISLOP_BIN`
- `./ai.sh verify` - expected: exit 0, `parity: 0 stale file(s), 12 gap(s)`, `ok codex: no known startup problem`

## Danger zones
- The global hook paths are absolute paths into the `~/ai` checkout. Checking out a branch without those files makes the hooks error on every edit.
- `bootstrap/install.ps1` runs under `$ErrorActionPreference = "Stop"` on PowerShell 5.1; test changes in `powershell.exe` 5.1. The rulesync step now runs after the clone because it reads `engine/config.json`.
- `engine/ai.mjs` `stripJsonc` - every config file is read through it.
- `HARNESS` in `engine/ai.mjs` drives sync targets, project targets and verify rows; `HARNESS_DIRS` must cover every top-level home folder a target writes, or verify reports its files under `null`.
- Changing the rulesync pin changes every tool's files on every machine at the next sync.
- Hooks run plain `node`/`aislop` from the PATH the agent app started with.
- Hook matchers are Claude Code tool names (`Bash`, `Edit|Write|MultiEdit`); only Claude Code is proven (step 6).
