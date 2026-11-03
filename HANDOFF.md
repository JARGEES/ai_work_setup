# HANDOFF
updated: 2026-11-03T21:00:00+02:00   by: Claude Code (claude-opus-5-5)   branch: feat/verify-parity   head: see `git log -1`

## Goal
The whole workspace - rules, skills, commands (shape/design/plan/...), subagents, hooks, MCP, permissions, profiles, library items such as the REA pack, council - must work the same in every AI tool and surface (Claude Code CLI and desktop, Codex CLI/desktop/IDE, Antigravity CLI and desktop, Copilot CLI and VS Code, Cursor) on every machine, independent of the model behind it. Where a tool has no equivalent, `ai verify` names the gap. End state: one command (`ai connect`, planned) run from any terminal in a project connects every installed tool, then `/resume` (`$resume` in Codex) continues the task.

## Status
Plan agreed with the user 2026-11-03 (9 steps); all 9 steps done on the DanielMi station:
1. Codex fix merged: `fix/verify-codex-sandbox` -> `main` (2943fd1) -> `feat/rea-pack` (81a4a3e); synced. Codex startup check in verify; every command staged as a skill for Codex (`$plan`, `$resume`, ...).
2. `ai verify` parity check (16e51ee) - done: regenerates each feature into a throwaway home, compares every file with the real home per tool x feature, lists every part rulesync skipped, exits 1 on a stale file or a failed startup check. Live run: 0 stale, 12 gaps, ~33 s.
3. rulesync pinned to 43.5.0 in `engine/config.json` (37d57e4) - done: engine refuses another version; installers (after the clone) and CI install the pinned one. Output of 32.0.0 vs 43.5.0 diffed on scratch homes first: same 146 files; 43.5.0 adds Copilot's guard/slop hooks and fixes Antigravity hook and MCP formats. Installed globally on DanielMi.
4. Antigravity desktop (`antigravity-ide`) is a target (acd9c2a) - done: it now gets `~/.gemini/config/skills`.
5. Commands as skills for Copilot too (d37424d) - done, global scope only: `["codexcli","copilot","copilotcli"]`; projects keep Copilot's real command files.
6. Portable hooks per tool - done, unit-tested only: `core/hooks.jsonc` has per-tool blocks (Copilot `bash|powershell` / `edit|create`, Cursor `Shell` / `Write`, Antigravity `run_command`, no slop check); the scripts take `--tool copilot|cursor|antigravity` to answer in that tool's format and read Copilot's `toolArgs` string, Antigravity's `toolCall.args` and Codex's apply_patch text. `core/permissions.jsonc` rules rewritten as `words *`, so Codex now gets every allow and every deny except `rm -rf /*`, `rm -rf ~*`, `git clean -f*` (the guard covers those). Before this Codex silently allowed `git branch -D` (the `git branch` allow is a prefix rule and the deny was dropped). No tool was driven live with a hook firing.
7. Profiles and REA in every tool - done, no code change needed: `ai init` with each of the 8 profiles on scratch projects put every profile skill, subagent and MCP server into the files of every tool (`.claude/`, `.agents/` for Codex and Antigravity, `.cursor/`, `.github/` + `.vscode/mcp.json` for Copilot, `.mcp.json`, `.codex/config.toml`); file-scoped rules land per tool and Codex/Antigravity reach them through the list in `AGENTS.md` (`.agents/memories/`). The engine test now inits a reverse-engineering project and checks the REA skill and MCP server in each tool (12 cases).
8. `ai connect [dir]` - done: from a project terminal it pulls the workspace (fast-forward only; skipped with a note when the checkout is dirty, has no upstream, or the network fails), runs `ai sync`, runs `ai regen` when the project has `ai/rulesync/` (otherwise prints the `ai init ... --profile` line - it never inits by itself), runs the verify report, then prints the HANDOFF.md `updated:` line and, per installed tool, the binary and what to type (`/resume` in Claude Code, `$resume` in Codex, `resume from HANDOFF.md` elsewhere). Exit 1 on a stale file or failed startup check. Ran live from `C:personalai_work_setup` on DanielMi: exit 0. `ai verify`'s exit code moved to `main`; `cmdVerify` now returns ok.
9. README and `docs/` - done: README (tools, `ai connect`, resume per tool, verify, pinned rulesync, how each tool gets commands/hooks/permissions, Gemini CLI), docs 00/02/03/04/05 and the three HTML guides corrected where they were wrong; installers now check `agy` and print Antigravity's install script (antigravity.google/docs/getting-started). Left as is: `docs/01-WORKSPACE-DESIGN.md` (dated design draft) and `docs/Agentic-Workspace-Handbook.pdf` (v0.1, no generator, already stale).
- `feat/verify-parity` (steps 2-9, on top of `feat/rea-pack`) was fast-forwarded into `main` and pushed to origin on 2026-11-03 with the user's yes (`0c22222..3ad7dac`). Other stations get it with `git pull` + `ai sync` (or `ai connect`). CI result not seen: `gh run list` returns HTTP 404 for this repo from DanielMi. `feat/rea-pack` and `feat/verify-parity` are now fully in `main` and were not pushed as branches.
- DanielMi station (`rdwrazure-gvjav`): `$HOME\ai` is a junction to `C:\personal\ai_work_setup`; codex-cli 0.166.0 runs with a hand-added `[windows] sandbox = "elevated"` in `~/.codex/config.toml` (backup `config.toml.bak-2026-11-03`); rulesync 43.5.0 global; `local/secrets.env` exists. A worktree of `main` sits at `C:\personal\ai_work_setup-verify` (can be removed).
- `C:\personal\BreakingNewsGlobal` has only `ai/rulesync/rules/project.md`; `ai regen` has never run there, so no tool sees its project rules.
- Older items unchanged: learn-style never run on a real session; caliper eval never run against a model; second machine not set up.

## Decisions
- `ai connect` prints resume phrases, not tool flags: Claude Code lets a user command replace its built-in `/resume` (code.claude.com/docs/en/skills); Copilot CLI and Antigravity CLI have their own `/resume` with no documented precedence, so they get `resume from HANDOFF.md`, which the model-invoked `handoff` skill answers to. It never runs `ai init` itself - attaching writes many files into the project, which is the user's call.
- `HARNESS_BINS.gemini` is `agy` only: `gemini` is the Gemini CLI, which rulesync 43.5.0 no longer targets (Antigravity CLI replaced it); counting it made verify and connect claim Antigravity was installed. Gemini CLI still reads `~/.gemini/GEMINI.md` but gets no skills, hooks or MCP from the workspace.
- Per-tool hook blocks in `core/hooks.jsonc` (rulesync replaces an event per tool) plus a `--tool` flag on the scripts, not payload sniffing: which protocol a hook speaks is fixed by where it is installed. Antigravity blocks with JSON `{"decision":"deny"}` and exit 0 (exit 2 is undocumented there); Copilot gets exit 2 plus JSON `permissionDecision`; Copilot/Cursor slop feedback is JSON `additionalContext`/`additional_context` with exit 0.
- Permission prefixes `x*` became `x *`: Claude Code matches `x *` against bare `x` too (code.claude.com/docs/en/permissions), so Claude only loses matches like `lsof` for `ls*` and `npm run test:unit` for `npm run test*`. `git push --force-with-lease *` is denied explicitly to keep what `--force*` covered. Codex: a forbidden rule beats a broader allow (checked with `codex execpolicy check`).
- verify derives the parity table from rulesync itself (generate per feature into a temp HOME, compare), not from a hand list of files - a list goes stale with every tool change, which is how verify missed both Codex failures. Only path prefix -> tool (`HARNESS_DIRS`) and tool display names (`HARNESS_LABELS`) are hand-kept.
- rulesync `--global` ignores `--output-roots`, so verify and tests point HOME/USERPROFILE at a temp folder.
- A second pass regenerates on top of copies of the live files so files rulesync merges into (settings.json, config.toml) compare exactly.
- Pin 43.5.0 although it was released the same day: rulesync ships a major every 1-2 days (32 -> 43.5 in 3 weeks) and 43.5.0 is the release validated against codex 0.166.0. Change the pin only after diffing output on a scratch home.
- Commands become skills (`disable-model-invocation: true` -> Codex `allow_implicit_invocation: false`) for tools without commands; a command named like a skill is skipped (the skill covers it). Rejected: rulesync `--simulate-commands` (prompt text like `s/plan`, not real entries).
- Codex on Windows keeps deny-read rules and uses the elevated sandbox (user's choice 2026-11-03); the key is per machine, `ai sync` keeps it. Writing it from the engine for `"os": "windows"` was offered, not requested.
- The startup check reads config only and never launches a tool - `codex sandbox -- cmd /c echo` hung 90 s+ on the elevated setup's admin prompt. No "running as administrator" check: verify's shell says nothing about the shell Codex starts from.
- Earlier decisions (aislop wrapping, telemetry off, CI scope, caliper in `evals/`, `~/ai` junction, BOM in `stripJsonc`, learn-style scopes, `60-style-<lang>.md`) stand; see git history of this file.

## Tried & failed
- Checking Codex rules with `codex execpolicy check ... <dangerous command>` from the agent's shell - the workspace guard blocks the command text itself. The engine test runs it with the strings assembled from pieces.
- Antigravity slop check - PostToolUse output is `{}` only, nothing reaches the agent (antigravity.google/docs/hooks).
- Codex commands in `~/.codex/prompts/*.md` (rulesync's codexcli commands output, still in 43.5.0) - codex-cli 0.166.0 does not list them; OpenAI docs mark custom prompts deprecated in favour of skills.
- `rulesync generate --global --output-roots <dir>` - writes into the real home, not `<dir>`.
- `node -p "require('$DEST/engine/config.json')"` in Git Bash on Windows - Windows node cannot resolve `/c/...`; `cd "$DEST"` first and require a relative path.
- Earlier entries (aislop `ci --include`, `irm | iex`, PS 5.1 fnm/Add-Content/BOM, escape characters through sed/Edit) still apply; see git history of this file.

## Open questions
- Gemini CLI (0.63.0 on DanielMi): rulesync has no target for it. Support it by hand (skills, MCP and hooks into `~/.gemini/settings.json` / `~/.gemini/skills`), or treat Antigravity CLI as its replacement? (blocks Gemini CLI parity)
- The workspace `resume` command replaces Claude Code's built-in `/resume` session picker in Claude Code (per its docs; the built-in's aliases still run the built-in). Rename it (e.g. `pickup`) or keep it?
- Delete the merged local branches `feat/rea-pack`, `feat/verify-parity`, and the `C:personalai_work_setup-verify` worktree (it holds `main`, so the live checkout cannot switch to `main` until it is removed)?
- Merge `feat/rea-pack` into `main`? (blocks a clean merge of `feat/verify-parity`, which contains it)
- `feat/gemini-cli-target` (08fef76, unpushed): rulesync 43.5.0 has no Gemini CLI target (checked in its dist: "Antigravity CLI is the successor to Gemini CLI") - drop it?

## Next steps
1. Live-check one hook per tool where installed (Codex, Copilot CLI): ask the agent to run a guarded command in a scratch repo and confirm it is blocked; log a real payload if not.
2. In `C:\personal\BreakingNewsGlobal`: `ai connect`, review the regenerated files, commit.

## Verify
Run from `~/ai` with Node 22. All passed on 2026-11-03 at the step 9 commit on the DanielMi station:
- `./ai.sh validate` - expected: `validate: ok (0 warning(s))`
- `node engine/ai.test.mjs` - expected: `all passed` (44 cases, ~5 min; the 3 Codex rule cases need `codex` on PATH; needs rulesync 43.5.0 on PATH; the 4 Codex sandbox cases run on Windows only)
- `node core/hooks/pre-tool-guard.test.mjs` - expected: `all passed`
- `node core/hooks/aislop-check.test.mjs` - expected: `all passed`; needs aislop on PATH or `AISLOP_BIN`
- `./ai.sh connect` from the workspace folder - expected: exit 0, `project: the workspace itself`, a `resume` section listing the installed tools
- `./ai.sh verify` - expected: exit 0, `parity: 0 stale file(s), 11 gap(s)`, `ok codex: no known startup problem`

## Danger zones
- The global hook paths are absolute paths into the `~/ai` checkout. Checking out a branch without those files makes the hooks error on every edit.
- `bootstrap/install.ps1` runs under `$ErrorActionPreference = "Stop"` on PowerShell 5.1; test changes in `powershell.exe` 5.1. The rulesync step now runs after the clone because it reads `engine/config.json`.
- `engine/ai.mjs` `stripJsonc` - every config file is read through it.
- `HARNESS` in `engine/ai.mjs` drives sync targets, project targets and verify rows; `HARNESS_DIRS` must cover every top-level home folder a target writes, or verify reports its files under `null`.
- Changing the rulesync pin changes every tool's files on every machine at the next sync.
- Hooks run plain `node`/`aislop` from the PATH the agent app started with.
- Hook payload fields and answer formats for Copilot, Cursor and Antigravity come from their docs (partly read through summaries), not from a logged real payload; only Claude Code is proven live. Copilot VS Code reads `~/.copilot/hooks/copilot-ide-hooks.json` with the CLI's tool names - unverified.
- `core/permissions.jsonc` bash rules must be literal words optionally followed by ` *`; any other glob is dropped by Codex, even a deny (verify lists it under `gap codex permissions`).
