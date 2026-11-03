# HANDOFF
updated: 2026-11-03T12:00:00+02:00   by: Claude Code (claude-opus-5-5)   branch: fix/verify-codex-sandbox   head: see `git log -1`

## Goal
Make this workspace the best multi-agent coding setup across Claude Code, Codex, Gemini, Copilot and Cursor, with agents that do not produce AI code slop. Concretely: rules that keep changes surgical, a skill that learns the user's coding style from their own edits, a deterministic slop check on every agent edit and in CI, and evals that prove a skill actually helps. Then roll the setup out to every machine the user works on.

## Status
- Surgical-change rules in `core/rules/30-quality.md` (cee502f) - done, synced on the Danny PC
- `learn-style` skill, adapted from mattpocock/skills `retro` (e2b9958) - done; never run on a real session
- learn-style scopes + walk-through (2b4a9c1..897a0a7) - done, merged to main and pushed 2026-10-29, synced on the Danny PC: every lesson tagged global or project, one-by-one confirmation of exact text before writing, global one-language lessons in `core/rules/60-style-<lang>.md`; `ai add rule --globs` now makes file-scoped core rules non-root (2b4a9c1)
- aislop post-edit hook `core/hooks/aislop-check.mjs` + PR-only CI gate (9c4a148) - done; aislop 0.18.1 installed globally on the Danny PC 2026-10-24, and the configured hook command reports findings when run directly. It did not fire inside the session that was already running when the hook was added; confirm in a new session.
- caliper eval `evals/learn-style.eval.yaml` (07c48c7) - spec valid; never run against a model (costs tokens)
- Bootstrap fixes for fresh Windows / PowerShell 5.1 machines (b0fbec2, c4f2240, 06df609, 26095da) - done, tested on the Danny PC only
- DanielMi station (`rdwrazure-gvjav`) setup - done 2026-10-25: installer reached "Done.", `ai verify` shows rules, skill and mcp `yes` for every tool; `$HOME\ai` is a junction to `C:\personal\ai_work_setup`. `local/secrets.env` was created from the example and still needs values. The claude and cursor CLIs are not installed there (the Claude desktop app is used). codex-cli 0.166.0 is installed (2026-11-03) and `~/.codex/config.toml` has a hand-added `[windows] sandbox = "elevated"` (backup: `~/.codex/config.toml.bak-2026-11-03`); Codex started with it on 2026-11-03 (GPT-6-Astra, in `C:\personal\BreakingNewsGlobal`).
- `ai verify` startup check for Codex on Windows (branch `fix/verify-codex-sandbox`, unpushed, not merged) - done and tested on the DanielMi station: fails when `~/.codex/config.toml` has deny-read filesystem rules but no elevated Windows sandbox, which made `codex` refuse to start with "windows unelevated restricted-token sandbox cannot enforce deny-read restrictions directly".
- Commands as Codex skills (same branch) - done, tested with a sync into a scratch home, NOT yet synced into the real home: codex-cli 0.166.0 does not list the `~/.codex/prompts/*.md` commands rulesync writes, so `stageCore` also stages every command as a skill with `targets: ["codexcli"]` and `disable-model-invocation: true` (rulesync turns that into `agents/openai.yaml` `allow_implicit_invocation: false`). In Codex they are `$plan`, `$resume`, ... or picked from `/skills`. Commands named like a skill (`handoff`, `council`) are skipped; the skill covers them. The verify "command" column for codex now checks `~/.agents/skills/resume/SKILL.md`.
- `C:\personal\BreakingNewsGlobal` on the DanielMi station has only `ai/rulesync/rules/project.md` and no generated tool files; `ai regen` has not been run there.
- Stations section in `core/rules/20-handoff.md` (46101b3) - done, synced on the DanielMi station
- Second machine setup - not started

## Decisions
- Adopt existing tools instead of writing our own: Karpathy CLAUDE.md lines, mattpocock `retro`, aislop, caliper - the user asked for widely used options; all MIT.
- learn-style needs 2+ pieces of evidence per pattern and writes only approved items; mechanical patterns become checks, not prose - matches the user's "nothing written without my yes" rule.
- The hook wraps `aislop scan --json --include <files>` instead of `aislop hook install --claude` - that installer writes Claude-only settings outside our source of truth; ours is generated for every tool by rulesync.
- The hook reports only findings on the lines the edit changed - otherwise every edit to an old file nags about code the agent did not write.
- Telemetry is forced off (`AISLOP_NO_TELEMETRY=1` in the hook and CI; `telemetry.enabled: false` in the project template) - aislop reports usage by default.
- CI gates only the files a PR changes (`aislop ci --changes --base`) - a full gate fails on existing code (`~/ai` scores 69 against the default bar of 70).
- Codex on Windows keeps the deny-read rules and uses the elevated sandbox instead of dropping the rules for Codex - the user chose protection over a setup-free start (2026-11-03). The setting is per machine for now: `core/overrides/` is not wired into the engine, and `ai sync` (rulesync) keeps the hand-added key. Writing it from the engine when `machine.jsonc` says `"os": "windows"` was offered but not requested.
- The startup check reads config only; it never launches a tool - `codex sandbox -- cmd /c echo` hung for 90s+ waiting on the elevated setup's admin prompt. An "running as administrator" check was left out: the shell running `ai verify` says nothing about the shell Codex is started from.
- caliper specs live in a top-level `evals/` folder, not inside the skill folders - sync would otherwise copy them into every tool's skill folder.
- An existing clone elsewhere is linked to `~/ai` with a junction, not moved - the profile lines and skills hard-code `~/ai`.
- BOM handling is in the engine's `stripJsonc`, not the installer - it also covers files saved from Notepad.
- learn-style stays one command with a scope tag per lesson - the user chose this over separate learn-global / learn-local commands.
- Global one-language lessons go to `core/rules/60-style-<lang>.md` (root: false, globs), not `library/rules/stack/` - library rules only reach projects whose profile selects them, and `ai sync` never ships library. Verified 2026-10-28 with a global sync into a scratch home: Claude gets `~/.claude/rules/*.md` with `paths:`, Copilot `~/.copilot/instructions` with `applyTo:`, Codex folds it into `~/.codex/AGENTS.md` (always on), Gemini ignores non-root rules in global mode, Cursor has no global rules. In projects every tool gets it after `ai regen`.
- Global mechanical lessons become a rule line plus an offer to add the check to the current project - no linter config is shared across projects.

## Tried & failed
- `aislop ci --include ...` - `ci` ignores `--include` and scans the whole repo; use `scan --include` for scoped checks and `ci --changes --base` for PRs.
- The README's one-liner `irm .../install.ps1 | iex` - 404, because the repo is private. Fixed in 26095da: clone, then run the installer.
- `fnm install 22 2>$null` under `$ErrorActionPreference = "Stop"` - PowerShell 5.1 turned fnm's warning ("Version already installed") into a terminating error. Fixed in b0fbec2.
- `Add-Content $PROFILE` on a fresh account - "Could not find a part of the path ...\Documents\WindowsPowerShell\...". Fixed in c4f2240.
- `Set-Content -Encoding utf8` in PS 5.1 writes a BOM, and the engine failed with `Unexpected token` reading `local/machine.jsonc`. Fixed in 06df609, with a regression test.
- Writing `\uFEFF`, `\a` or `\b` through Python heredocs, sed or the Edit tool inserted the literal characters instead of the escape. Write such text with Node and `String.fromCharCode(92)`, then scan for control characters.

## Open questions
- Run the caliper eval against a model? Each run costs tokens. (blocks next step 7)
- Merge or drop `feat/gemini-cli-target` (08fef76, unpushed)? Until it is merged, Gemini CLI commands and settings are not regenerated by sync. (blocks nothing listed)

## Next steps
1. On every other station (DanielMi, second machine): `git -C "$HOME\ai" pull --ff-only`, then `& "$HOME\ai\ai.ps1" sync`. Existing projects need `ai regen` to pick up new core rules.
2. On the DanielMi station: the user fills in `$HOME\ai\local\secrets.env` (the agent must not read or write it). Done when a new terminal loads it without errors.
3. On DanielMi: have an agent create a file containing an empty `try/catch` in any git repo; done when the agent receives an `aislop: N finding(s)` message.
4. On the Danny PC, in a NEW Claude Code session: have the agent write a file with an empty `try/catch` in a git repo; done when it receives an `aislop:` message. (aislop is already installed there.)
5. Second machine: follow README "5-minute start". If it already has a clone elsewhere, link it with a junction to `$HOME\ai`, then run the installer and `npm i -g aislop@0.18.1`.
6. After the next long session, run `/learn-style` and check that its proposals cite two pieces of evidence each, carry a scope tag, and that each kept lesson is walked through before anything is written.
7. Optional: `uvx --from caliper-eval==0.19.1 caliper run evals/learn-style.eval.yaml --k 1` (only after the user says yes to the cost).
8. Optional cleanup: delete the merged local branches `feat/anti-slop-loop`, `fix/bootstrap-ps51-stderr`, `fix/bootstrap-fresh-machine` and `feat/learn-style-scope` (ask first).

## Verify
Run from `~/ai` with Node 22 (`ai.ps1` and `ai.sh` switch to it through fnm). All of these passed on 2026-10-29 at 897a0a7:
- `./ai.sh validate` - expected: `validate: ok (0 warning(s))`
- `node engine/ai.test.mjs` - expected: `all passed` (13 cases; the 4 Codex sandbox cases run on Windows only, and the 4 staging cases need rulesync on PATH)
- `node core/hooks/pre-tool-guard.test.mjs` - expected: `all passed`
- `node core/hooks/aislop-check.test.mjs` - expected: `all passed` (7 cases); needs aislop on PATH or `AISLOP_BIN`, otherwise the cases that expect a report fail
- `uvx --from caliper-eval==0.19.1 caliper validate evals/learn-style.eval.yaml` - expected: `OK Spec is valid`
- `./ai.sh verify` - expected: rules, skill and mcp show `yes` for every tool

## Danger zones
- The global hook path is an absolute path into the `~/ai` checkout (`.../ai/core/hooks/aislop-check.mjs`). Checking out a branch without that file makes the hook error on every edit.
- `bootstrap/install.ps1` - runs under `$ErrorActionPreference = "Stop"` on PowerShell 5.1, where native-program warnings, missing folders and BOMs have each broken it. Test changes in `powershell.exe` 5.1, not pwsh 7.
- `engine/ai.mjs` `stripJsonc` - every config file is read through it; keep `engine/ai.test.mjs` passing.
- Hooks run plain `node` and `aislop` from the PATH the agent app was started with. If only fnm provides Node 22, apps may not see it. The Danny PC now has system Node 24.22.1 (winget `OpenJS.NodeJS.LTS`, 2026-10-24); the README new-machine steps now install it before cloning. `ai.ps1`/`ai.sh` remain the safe way to run the engine.
- Copilot skips matcher hooks (the guard and slop hooks). Cursor and Codex tool names may not match `Edit|Write|MultiEdit`; only Claude has been tested.
