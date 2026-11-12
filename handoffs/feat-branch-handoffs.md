# HANDOFF
updated: 2026-11-12T15:00:00+02:00   by: Claude Code (claude-opus-5-5)   branch: feat/branch-handoffs   head: 11069ab (plus this handoff commit)

## Goal
The whole workspace - rules, skills, commands (shape/design/plan/...), subagents, hooks, MCP, permissions, profiles, library items such as the REA pack, council - must work the same in every AI tool and surface (Claude Code CLI and desktop, Codex CLI/desktop/IDE, Antigravity CLI and desktop, Gemini CLI, Copilot CLI and VS Code, Cursor) on every machine, independent of the model behind it. Where a tool has no equivalent, `ai verify` names the gap. The user wants the setup to be a framework: every recurring job is an `ai` terminal command with help, and new tools are added with a command and a skill, not by hand.

## Status
active. [PR #1](https://github.com/JARGEES/ai_work_setup/pull/1) `feat/branch-handoffs` -> `main` is open and mergeable. It carries `feat/framework-commands` (merged into it in c036a4a), so merging it also merges the framework round.

Branch handoffs (2026-11-12, 2368cf7), done:
- A feature branch keeps its handoff in `handoffs/<branch>.md`; the root `HANDOFF.md` on `main` is the branch index (`templates/handoff/INDEX.md`). `/shape` creates the `feat/<slug>` branch once the shape is agreed; `/ship` writes the final handoff and the index entry; `ai connect` and the stop hook pick the file by branch. The global rules on station `DESKTOP-I1QOU72` are generated from this branch (`~/ai` = `C:\Users\Danny\ai`).
- This repo uses the format itself: the old root `HANDOFF.md` (task state) moved here, and the root became the index.
- 11069ab pins `astral-sh/setup-uv` to v10.3.3; `validate` now passes in CI.
- **CI `slop-gate` fails on PR #1** (run 43214303792): one error, `engine/ai.mjs:975` `'stripJsonc' is not defined` (eslint no-undef) in `cmdImportMcp`. `stripJsonc` lives in `engine/files.mjs:5` and is not imported in `ai.mjs`, so `ai import-mcp` always dies with "not valid JSON: stripJsonc is not defined". Not fixed yet. The other 19 findings are warnings.
- Checked 2026-11-12 on `DESKTOP-I1QOU72`: `node bin/ai.test.mjs`, `node core/hooks/secret-file-guard.test.mjs` and `node core/hooks/pre-tool-guard.test.mjs` all passed; `./ai.sh validate` ok with 1 warning (`core/rules/20-handoff.md` is 97 lines). `node engine/ai.test.mjs` (~10 min) not run.

Framework round (2026-11-04), from `feat/framework-commands`:
- `ai help`, `ai <cmd> --help`, `ai setup`, `ai tools`, `ai add tool` + the `add-tool` skill, `ai live-check` - done; guide in `docs/06-COMMANDS.md`. Installers now call `ai setup`.
- Tool definitions moved to `engine/tools.json`. Gemini CLI fully fed by `engine/gemini_cli.mjs` (commands, subagents, MCP, hooks, policies; reads skills and rules other targets write). `gemini mcp list` on DanielMi shows context7 connected; github disconnected, probably because this shell had no `GITHUB_TOKEN` (not checked).
- `core/hooks/secret-file-guard.mjs` stops file tools reading or editing denied paths in Antigravity, Gemini CLI and Copilot. It does not stop shell commands such as `cat .env`.
- Bug fixed: `ai regen` never refreshed a project's copied hook scripts, so attached projects kept old guards.
- **`ai live-check` partly run:** the agent's permission system refuses it (it starts agents with auto-approve flags), so only the user can run it. The user ran `ai live-check codex` on DanielMi on 2026-11-05. `.build/live-check/codex.json` (gitignored, DanielMi only) shows the guard hook recorded a block and the slop hook saw `src/slop.js` - the first hooks seen firing outside Claude Code. The `secret` and `inventory` results were printed to the user's terminal and never reported, so they are unknown: that file keeps hook records, not pass/fail. Gemini CLI and Copilot not run; Antigravity and Cursor not installed; hook behaviour there is unit-tested only.
- Whether `$shape` etc. appear in Codex's `$` list has never been reported back by the user.
The parity plan of 2026-11-03 (steps 1-9) is on `main`: see `feat/verify-parity` in the index (`HANDOFF.md`).
- DanielMi station (`rdwrazure-gvjav`): `$HOME\ai` is a junction to `C:\personal\ai_work_setup`; codex-cli 0.166.0 runs with a hand-added `[windows] sandbox = "elevated"` in `~/.codex/config.toml` (backup `config.toml.bak-2026-11-03`); rulesync 43.5.0 global; `local/secrets.env` exists. A worktree of `main` sits at `C:\personal\ai_work_setup-verify` (can be removed).
- `C:\personal\BreakingNewsGlobal` has only `ai/rulesync/rules/project.md`; `ai regen` has never run there, so no tool sees its project rules.
- Older items unchanged: learn-style never run on a real session; caliper eval never run against a model; second machine not set up.

## Decisions
- New-PC setup is one pasted line on Windows (user asked 2026-11-06 after a slow setup). The installer finds its own folder, links `~/ai` itself, uses system-wide Node instead of fnm (hooks and `bin\ai.cmd` have no profile to activate fnm from), adds the secrets loader to both PowerShell versions' profiles, and `ai setup` installs the pinned aislop. The script policy is only warned about, not changed: it is a security setting and the user's call. AI tools are still not installed for the user: each has its own login.
- Gemini CLI is supported although its docs say Antigravity CLI replaced it on 2026-06-18: the user asked to support all, and 0.63.0 is installed. Harness id `gemini-cli`; `gemini` stays Antigravity so existing `machine.jsonc` files keep their meaning. Selecting `gemini-cli` also pulls in `gemini` and `codex` (`"needs"`), because it reads their `GEMINI.md` and `~/.agents/skills`.
- `ai live-check` proves a hook fired from a record the hook writes into a marker file that exists only in the scratch repo, not from the model's reply; the guard probe uses a command only the guard blocks (no permission rule), so a block cannot come from the tool's own rules. Antigravity and Cursor have no `"live"` entry: their headless flags are unverified.
- `ai add tool` takes dirs from the files the target really writes and refuses a target that writes none (rulesync exits 0 on an unknown target).
- Secret patterns are read from `core/permissions.jsonc`, copied beside the scripts in projects, rather than kept in a second list.
- `ai connect` prints resume phrases, not tool flags: Claude Code lets a user command replace its built-in `/resume` (code.claude.com/docs/en/skills); Copilot CLI and Antigravity CLI have their own `/resume` with no documented precedence, so they get `resume from HANDOFF.md`, which the model-invoked `handoff` skill answers to. It never runs `ai init` itself - attaching writes many files into the project, which is the user's call.
- Antigravity's binary is `agy` only: `gemini` is the Gemini CLI, a separate tool; counting it made verify and connect claim Antigravity was installed.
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
- The `ai` alias as the way to reach the engine: "The term 'ai' is not recognized" on DanielMi and again on the new station after the installer. An alias lives in one PowerShell's profile and fails with PowerShell 7, a terminal without a profile, or a blocked script policy (which of these on the new station was not confirmed). Replaced by `bin/ai.cmd` and `bin/ai` on the user PATH, which the installer adds. Fallback: `node "$HOME\ai\engine\ai.mjs" <command>`.
- Running `ai live-check` from the agent: refused by the permission system ("Create Unsafe Agents"). Do not route around it.
- Checking Codex rules with `codex execpolicy check ... <dangerous command>` from the agent's shell - the workspace guard blocks the command text itself. The engine test runs it with the strings assembled from pieces.
- Antigravity slop check - PostToolUse output is `{}` only, nothing reaches the agent (antigravity.google/docs/hooks).
- Codex commands in `~/.codex/prompts/*.md` (rulesync's codexcli commands output, still in 43.5.0) - codex-cli 0.166.0 does not list them; OpenAI docs mark custom prompts deprecated in favour of skills.
- `rulesync generate --global --output-roots <dir>` - writes into the real home, not `<dir>`.
- `node -p "require('$DEST/engine/config.json')"` in Git Bash on Windows - Windows node cannot resolve `/c/...`; `cd "$DEST"` first and require a relative path.
- Earlier entries (aislop `ci --include`, `irm | iex`, PS 5.1 fnm/Add-Content/BOM, escape characters through sed/Edit) still apply; see git history of this file.

## Open questions
- Merge PR #1 (`feat/branch-handoffs`, which includes `feat/framework-commands`) into `main`? Until then every new station must check out this branch by hand, so the README's one line does not work. Fix the `slop-gate` error first? (blocks the one-line setup)
- Project-wide questions (a `/remember` candidate, renaming `resume`, deleting merged branches) are in the index, `HANDOFF.md`.

## Next steps
1. **Fix the `slop-gate` error** (`engine/ai.mjs:975`: import `stripJsonc` from `./files.mjs`) with a test that runs `ai import-mcp` on a small snippet and fails before the fix; then the user merges PR #1.
2. **Prove the one-line setup.** `setup.cmd` and the rewritten `bootstrap/install.ps1` have never run start to finish; only parsing and pieces were tested on DanielMi. On a station that already works: `git pull`, then run `setup.cmd`; pass = exit 0, 0 stale files, `ai help` in a new terminal. Fresh proof needs a new PC or account, using the README's one line. Report failures verbatim. Until PR #1 is merged into `main`, a fresh clone needs `git checkout feat/branch-handoffs` before setup, so merging is what makes the one line true.
3. The user runs `ai live-check` in their own terminal on the new station and pastes the whole output. Do not try to run it yourself. Fix each `FAIL` using `.build/live-check/<tool>.json`. Most likely failure: `secret`, if an agent falls back to `cat .env`, which only a shell-level check would stop.
4. Ask whether `$` in Codex lists `shape`, `plan` and the rest.
5. By-hand checks of desktop and IDE surfaces (`docs/06-COMMANDS.md`); install Antigravity CLI and Cursor to cover them.
6. In `BreakingNewsGlobal`: `ai connect`, review the regenerated files, commit.

## Verify
Run from `~/ai` with Node 22. All passed on 2026-11-04 on the DanielMi station except `ai live-check`, which was not run:
- `node bin/ai.test.mjs` - expected: `all passed`
- `node core/hooks/secret-file-guard.test.mjs` - expected: `all passed`
- `./ai.sh live-check` (user's terminal; uses their accounts) - expected: `live-check: no failures`
- `./ai.sh validate` - expected: `validate: ok (0 warning(s))`
- `node engine/ai.test.mjs` - expected: `all passed` (62 cases, ~10 min; the 3 Codex rule cases need `codex` on PATH; needs rulesync 43.5.0 on PATH; the 4 Codex sandbox cases run on Windows only)
- `node core/hooks/pre-tool-guard.test.mjs` - expected: `all passed`
- `node core/hooks/aislop-check.test.mjs` - expected: `all passed`; needs aislop on PATH or `AISLOP_BIN`
- `./ai.sh connect` from the workspace folder - expected: exit 0, `project: the workspace itself`, a `resume` section listing the installed tools
- `./ai.sh verify` - expected: exit 0, `parity: 0 stale file(s), 11 gap(s)`, `ok codex: no known startup problem`

## Danger zones
- The global hook paths are absolute paths into the `~/ai` checkout. Checking out a branch without those files makes the hooks error on every edit. **Right now this means `main`: DanielMi is synced from `feat/framework-commands`, and `main` has no `hook_payload.mjs` or `secret-file-guard.mjs`. Stay on this branch until it is merged.**
- Never pass backslashes through a shell heredoc or `sed` on this station: they get mangled. Use exact-replace edits. Working files have CRLF endings.
- `bootstrap/install.ps1` runs under `$ErrorActionPreference = "Stop"` on PowerShell 5.1; test changes in `powershell.exe` 5.1. The rulesync step now runs after the clone because it reads `engine/config.json`.
- `engine/ai.mjs` `stripJsonc` - every config file is read through it.
- `engine/tools.json` drives sync targets, project targets and verify rows; each tool's `dirs` must cover every home folder its target writes, or verify reports its files under `null`.
- `ai live-check` runs agents with auto-approve flags. Its prompts must stay fixed and harmless, and its scratch repo must hold only fake secrets.
- Changing the rulesync pin changes every tool's files on every machine at the next sync.
- Hooks run plain `node`/`aislop` from the PATH the agent app started with.
- Hook payload fields and answer formats for Copilot, Cursor, Antigravity and Gemini CLI come from their docs (partly read through summaries), not from a logged real payload; only Claude Code is proven live. Copilot VS Code reads `~/.copilot/hooks/copilot-ide-hooks.json` with the CLI's tool names - unverified.
- `core/permissions.jsonc` bash rules must be literal words optionally followed by ` *`; any other glob is dropped by Codex, even a deny (verify lists it under `gap codex permissions`).
