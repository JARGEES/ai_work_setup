# ai/ - agent workspace configuration for this repository

Everything human-edited for AI coding agents lives here, separate from product code:

- `rulesync/`        canonical source: project rule, profile-selected rules/skills/subagents, commands, MCP servers, hook scripts
- `rulesync.local/`  machine-only overlay (gitignored): local MCP servers, personal reminders
- `imported-legacy/` (optional) old tool config kept for reference; loaded by nothing

The dot-folders at the repository root (`.claude/`, `.cursor/`, `.codex/`, `.github/`, `.agents/`, `.vscode/mcp.json`, `.mcp.json`)
and the root `AGENTS.md` / `CLAUDE.md` are **generated from this folder**. Each tool reads them at a fixed path, so they cannot
move. Do not edit them; edit here and run `ai regen` (needs the `~/ai` workspace). `ai regen --check` reports drift.

`HANDOFF.md` at the root is the index of all branches on `main`; each feature branch keeps its own task state in `handoffs/<branch>.md` (see the handoff contract in the generated instructions).
