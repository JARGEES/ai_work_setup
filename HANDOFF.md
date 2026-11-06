# HANDOFF
updated: 2026-11-06T12:00:00+02:00   by: Claude Code (claude-opus-5-5)   branch: feat/framework-commands   head: 1f789d2 (plus this handoff commit)

## Goal
The whole workspace - rules, skills, commands (shape/design/plan/...), subagents, hooks, MCP, permissions, profiles, library items such as the REA pack, council - must work the same in every AI tool and surface (Claude Code CLI and desktop, Codex CLI/desktop/IDE, Antigravity CLI and desktop, Gemini CLI, Copilot CLI and VS Code, Cursor) on every machine, independent of the model behind it. Where a tool has no equivalent, `ai verify` names the gap. The user wants the setup to be a framework: every recurring job is an `ai` terminal command with help, and new tools are added with a command and a skill, not by hand.

## Status
Framework round (2026-11-04), on `feat/framework-commands`, not merged or pushed:
- `ai help`, `ai <cmd> --help`, `ai setup`, `ai tools`, `ai add tool` + the `add-tool` skill, `ai live-check` - done; guide in `docs/06-COMMANDS.md`. Installers now call `ai setup`.
- Tool definitions moved to `engine/tools.json`. Gemini CLI fully fed by `engine/gemini_cli.mjs` (commands, subagents, MCP, hooks, policies; reads skills and rules other targets write). `gemini mcp list` on DanielMi shows context7 connected; github disconnected, probably because this shell had no `GITHUB_TOKEN` (not checked).
- `core/hooks/secret-file-guard.mjs` stops file tools reading or editing denied paths in Antigravity, Gemini CLI and Copilot. It does not stop shell commands such as `cat .env`.
- Bug fixed: `ai regen` never refreshed a project's copied hook scripts, so attached projects kept old guards.
- **`ai live-check` partly run:** the agent's permission system refuses it (it starts agents with auto-approve flags), so only the user can run it. The user ran `ai live-check codex` on DanielMi on 2026-11-05. `.build/live-check/codex.json` (gitignored, DanielMi only) shows the guard hook recorded a block and the slop hook saw `src/slop.js` - the first hooks seen firing outside Claude Code. The `secret` and `inventory` results were printed to the user's terminal and never reported, so they are unknown: that file keeps hook records, not pass/fail. Gemini CLI and Copilot not run; Antigravity and Cursor not installed; hook behaviour there is unit-tested only.
- Whether `$shape` etc. appear in Codex's `$` list has never been reported back by the user.
- Project `C:\personal\helth` (profile `base`, attached with `ai init` on DanielMi): no commits, no remote; `project.md` and its `HANDOFF.md` are still the empty templates. It holds `fitness-app-product-spec.md` (828 lines) and only exists on DanielMi.

Plan of 2026-11-03 (9 steps):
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
- `ai init` in the user's terminal on DanielMi: "The term 'ai' is not recognized". The alias is only in the Windows PowerShell 5.1 profile, which is the shell the installer runs under; the user's terminal is probably PowerShell 7 or runs without a profile (not confirmed). The installer has the same gap on any station. Workaround: `& "$HOME\ai\ai.ps1" <command>`, or have the PowerShell 7 profile dot-source the 5.1 one.
- Running `ai live-check` from the agent: refused by the permission system ("Create Unsafe Agents"). Do not route around it.
- Checking Codex rules with `codex execpolicy check ... <dangerous command>` from the agent's shell - the workspace guard blocks the command text itself. The engine test runs it with the strings assembled from pieces.
- Antigravity slop check - PostToolUse output is `{}` only, nothing reaches the agent (antigravity.google/docs/hooks).
- Codex commands in `~/.codex/prompts/*.md` (rulesync's codexcli commands output, still in 43.5.0) - codex-cli 0.166.0 does not list them; OpenAI docs mark custom prompts deprecated in favour of skills.
- `rulesync generate --global --output-roots <dir>` - writes into the real home, not `<dir>`.
- `node -p "require('$DEST/engine/config.json')"` in Git Bash on Windows - Windows node cannot resolve `/c/...`; `cd "$DEST"` first and require a relative path.
- Earlier entries (aislop `ci --include`, `irm | iex`, PS 5.1 fnm/Add-Content/BOM, escape characters through sed/Edit) still apply; see git history of this file.

## Open questions
- Merge `feat/framework-commands` into `main`? Best after the full `ai live-check`. Until then every station must check out this branch. (blocks nothing; step 1 works around it)
- `C:\personal\helth` has no commits and no remote, so it cannot reach the new station. Commit it and create a private GitHub repo, or copy it by hand? (blocks continuing that project on the new station) Before its first commit, check `.env` there: `git check-ignore .env` says it is not ignored, yet `git status` does not list it, so it may be an empty folder. Not confirmed: agents are denied access to that path.
- Unconfirmed preference candidate, offered once: "Any recurring setup or maintenance job should become an `ai` terminal command with help, not a manual step." Add it with `/remember`?
- The workspace `resume` command replaces Claude Code's built-in `/resume` session picker in Claude Code (per its docs; the built-in's aliases still run the built-in). Rename it (e.g. `pickup`) or keep it?
- Delete the merged local branches `feat/rea-pack`, `feat/verify-parity`, and the `C:\personal\ai_work_setup-verify` worktree (it holds `main`, so the live checkout cannot switch to `main` until it is removed)?

## Next steps
1. **New station setup (the user is moving now).** `main` has no `ai setup`, so check out this branch BEFORE running the installer. Windows, from any folder: `git clone https://github.com/JARGEES/ai_work_setup.git "$HOME\ai"`, then `git -C "$HOME\ai" checkout feat/framework-commands`, then `powershell -ExecutionPolicy Bypass -File "$HOME\ai\bootstrap\install.ps1"`. This is also the first real test of the installer; report any failure verbatim. Then fill `local/secrets.env`, open a new terminal, install and log in to the tools, run `ai setup` again. Pass: exit 0, 0 stale files. If `ai` is not recognized, see Tried & failed.
2. The user runs `ai live-check` in their own terminal on the new station and pastes the whole output. Do not try to run it yourself. Fix each `FAIL` using `.build/live-check/<tool>.json`. Most likely failure: `secret`, if an agent falls back to `cat .env`, which only a shell-level check would stop.
3. Ask whether `$` in Codex lists `shape`, `plan` and the rest.
4. Make the installer give every PowerShell the `ai` alias (see Tried & failed), with a test.
5. By-hand checks of desktop and IDE surfaces (`docs/06-COMMANDS.md`); install Antigravity CLI and Cursor to cover them.
6. In `C:\personal\BreakingNewsGlobal`: `ai connect`, review the regenerated files, commit.

## Verify
Run from `~/ai` with Node 22. All passed on 2026-11-04 on the DanielMi station except `ai live-check`, which was not run:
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
