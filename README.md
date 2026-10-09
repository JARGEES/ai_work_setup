# ai - agentic workspace

One source of truth for every AI coding agent (Claude Code, Codex, Gemini CLI, GitHub Copilot, Cursor),
on every machine, with handoffs between them.

Write rules, skills, subagents, commands, MCP servers, hooks and permissions **once**, here.
The engine generates each tool's native files - globally (your home directory) and per project.

## 5-minute start (new machine)

```powershell
# Windows
irm https://raw.githubusercontent.com/JARGEES/ai_work_setup/main/bootstrap/install.ps1 | iex
```
```bash
# macOS / Linux / WSL
curl -fsSL https://raw.githubusercontent.com/JARGEES/ai_work_setup/main/bootstrap/install.sh | AI_REPO=https://github.com/JARGEES/ai_work_setup.git bash
```
Then fill `local/secrets.env`, open a new shell, and `ai verify`.

Already cloned? `./ai.ps1 sync` (Windows) or `./ai.sh sync`. Bootstrap adds an `ai` alias.

## Everyday

| I want to... | run |
|---|---|
| attach a project | `cd <repo>; ai init --profile python-api` -> fill `ai/rulesync/rules/project.md` -> `ai regen` -> commit |
| leave a task | inside any agent: `/handoff` |
| pick a task up (any tool, any machine, the web) | `/resume` |
| pull latest rules into a project | `ai regen` -> commit the diff |
| add a rule / skill / agent / command / MCP server | `ai add <kind> <name> [--library]` -> fill the TODOs -> `ai validate` -> commit -> push; other machines: `git pull && ai sync` |
| adopt an MCP server someone published | save their JSON snippet, `ai import-mcp <file>` (strips pasted secrets), then `ai wire <profile> --mcp <name>` |
| see what already exists | `ai list` |
| check this machine | `ai verify` |

## Layout

```
core/       always-on: rules (identity, workflow, handoff, quality, git, security), skills, subagents, commands, hooks, mcp, permissions
library/    opt-in: rules/{task,stack,infra}, skills, subagents, mcp - selected per project by a profile
profiles/   python-api, react-app, fullstack-ts, data-ml, infra-terraform (lists of library items)
templates/  files dropped into a project: project rule, HANDOFF.md skeleton
engine/     ai.mjs (sync / init / regen / validate / verify) - wrapped by ./ai.ps1 and ./ai.sh
bootstrap/  new-machine installers, secrets.example.env
local/      gitignored: secrets.env, machine.jsonc, overlay/
docs/       Start-Here.html (decision tree + flows) - read first; Agentic-Workspace-Atlas.html (reference);
            plain-language guide, how it works, design, file guide, project flow, deployed state, build notes, handbook (PDF)
```

## Rules of the house
1. Tool folders (`~/.claude`, `.cursor/`, `.github/`...) are **generated**. Edit `core/` or `library/`, never the outputs.
2. Bodies never name a tool. `ai validate` enforces it.
3. Generated files in projects are **committed** - cloud agents and teammates need nothing installed.
4. Secrets only as `${VAR}`; values live in `local/secrets.env`.
5. Every MCP server a harness should have must be declared here (the generator replaces tool MCP lists wholesale).

Engine: [rulesync](https://github.com/dyoshikawa/rulesync) (Node >= 22). Harness ids: claude=`claudecode`, codex=`codexcli`, gemini=`antigravity-cli`, copilot=`copilot`+`copilotcli`, cursor=`cursor`.
