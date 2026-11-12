# Build notes (2026-09-11) - what was verified and what is still open

## Verified on this machine (Windows 10, Node 22.23.2 via fnm, rulesync 16.27)
- `ai validate` catches: missing frontmatter, tool names in bodies, secret patterns, bad skill names, dangling profile refs.
- `ai sync` writes 85 files across `~/.claude`, `~/.codex`, `~/.gemini`, `~/.copilot`, `~/.cursor`; the pre-existing keys in `~/.claude/settings.json` were preserved (merge). A backup was left at `~/.claude/settings.json.pre-ai-sync.bak`.
- `ai init --profile python-api` on a throwaway repo: imports a pre-existing CLAUDE.md as `imported-claude.md`, copies 10 library items, merges MCP (github, context7, postgres), generates all tool files. `ai regen --check` detects a hand-edited generated file.
- Hooks: `pre-tool-guard.mjs` has a test suite (`node core/hooks/pre-tool-guard.test.mjs`, 13 cases) covering recursive deletes, force push, reset --hard, terraform apply, curl-pipe-shell, destructive SQL through a db client, and heredoc false positives. `handoff-check.mjs` emits a reminder when the branch's handoff file (`handoffs/<branch>.md`, or `HANDOFF.md` on main) is older than changed files.
- `aislop-check.mjs` (postToolUse, added 2026-10-24) runs aislop 0.18.1 on the edited files and reports findings only on the changed lines, exit 2. Tests: `node core/hooks/aislop-check.test.mjs` (7 cases, needs aislop on PATH or `AISLOP_BIN`). No-op where aislop is not installed. Telemetry forced off via `AISLOP_NO_TELEMETRY=1`.
- The guard is live in the Claude Code session that built this and blocked two of its own commands (heredoc prose) before the false-positive fix - which is how the heredoc handling got added.

## Verified 2026-11-03 (Windows 11, Node 22.23.2, rulesync 43.5.0 pinned, codex-cli 0.166.0)
- `ai verify` is a parity check: each feature is generated into a scratch home and every file compared with the real one per tool; rulesync's skip warnings are listed as gaps. 0 stale, 11 gaps on the DanielMi station.
- Codex on Windows refuses to start when the config has read blocks and the default sandbox; `[windows] sandbox = "elevated"` fixes it and `ai verify` checks for it.
- Hooks reach every tool with its own tool names (`core/hooks.jsonc`); Codex receives every permission rule except three root-delete/clean globs (checked with `codex execpolicy check`). Hook behaviour in Copilot, Cursor and Antigravity follows their docs and is unit-tested, not yet seen firing live.
- All 8 profiles put their skills, subagents and MCP servers into every tool's project files.

## Known behaviour to keep in mind
- Codex and Cursor MCP lists are replaced wholesale by the generator; Claude settings are merged. Declare every server canonically.
- rulesync has no Gemini CLI target; it writes Antigravity (CLI `agy` and desktop): rules -> `~/.gemini/GEMINI.md`, MCP -> `~/.gemini/config/mcp_config.json`, skills -> `~/.gemini/config/skills` and `~/.gemini/antigravity-cli/skills`. Gemini CLI gets its other files from `engine/gemini_cli.mjs`.
- Codex (0.166.0) no longer lists `~/.codex/prompts`, and Copilot CLI has no commands, so every command is also generated as a call-only skill for them (`$plan` in Codex).
- Cursor has no user-scope rules file; it gets rules only via project scope.
- Hook commands in project scope are relative (`node "ai/rulesync/hooks/x.mjs"`) and assume the harness runs hooks from the project root.
- Permissions: no `"*": "ask"` catch-all (it could override a harness's own auto/permission mode); only explicit allow/deny lists.

## Open items
- [ ] Codex and Copilot CLI are installed and `ai verify` passes; still open: see a guard hook block a command live in each, and install Antigravity CLI (`agy`).
- [ ] First real handoff: Claude Code -> Cursor on a real repo.
- [x] Pushed to https://github.com/JARGEES/ai_work_setup (private); bootstrap and README URLs point at it.
- [ ] Mine `C:\ai_workspace` libraries into `library/` (superpowers skills, ECC infra agents, claude-skills) - see `_review/`.
- [ ] Decide on ai-memory / concord-mcp (optional handoff upgrades).
- [ ] `core/overrides/` is empty; add only when a real tool-specific need appears.
