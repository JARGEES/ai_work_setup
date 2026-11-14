# ai - agentic workspace

One source of truth for every AI coding agent - Claude Code, Codex (CLI, desktop app, IDE), Antigravity (CLI and desktop),
Gemini CLI, GitHub Copilot (CLI and VS Code), Cursor - on every machine, with handoffs between them.

Write rules, skills, subagents, commands, MCP servers, hooks and permissions **once**, here.
The engine generates each tool's native files - globally (your home directory) and per project.

## 5-minute start (new machine)

The repo is private, so raw download links return 404: clone first (git prompts for GitHub sign-in), then run the installer from the clone.

Windows: paste this one line into PowerShell. It installs Git if missing, clones to `~/ai`, and runs the setup, which also installs Node and puts `ai` on your PATH.

```powershell
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { winget install --id Git.Git -e --silent --accept-source-agreements --accept-package-agreements; $env:PATH = [Environment]::GetEnvironmentVariable("PATH","Machine") + ";" + [Environment]::GetEnvironmentVariable("PATH","User") }; if (-not (Test-Path "$HOME\ai")) { git clone https://github.com/JARGEES/ai_work_setup.git "$HOME\ai" }; & "$HOME\ai\setup.cmd"
```
It prints what is left at the end: your secrets, logging in to your tools, and `ai live-check`. Anything wrong later? Run `setup.cmd` again.

macOS, Linux, WSL:

```bash
# install git and Node >= 22 with your package manager first (macOS: brew install git node)
git clone https://github.com/JARGEES/ai_work_setup.git ~/ai
bash ~/ai/bootstrap/install.sh
```
Already cloned somewhere else on Windows? Run `setup.cmd` from that clone; it links `~/ai` for you.

## Everyday

| I want to... | run |
|---|---|
| see every command | `ai help`, `ai help <command>`. Full guide: [docs/06-COMMANDS.md](docs/06-COMMANDS.md) |
| set up or repair a machine | `ai setup` |
| prove each tool really loads the workspace | `ai live-check` (uses your accounts and a few model calls) |
| connect a new AI tool | the `add-tool` skill, or `ai add tool <name> --rulesync <target>` |
| open any tool on any machine and carry on | `cd <repo>; ai connect` - pulls the workspace, syncs this machine's tools, regenerates the project's tool files, checks them, and prints what to type in each installed tool |
| attach a project | `cd <repo>; ai init --profile python-api` -> fill `ai/rulesync/rules/project.md` -> `ai regen` -> commit |
| leave a task | inside any agent: `/handoff` (Codex: `$handoff`) |
| pick a task up (any tool, any machine, the web) | Claude Code `/resume`, Codex `$resume`, the others: type `resume from the handoff file` (Copilot and Antigravity have their own built-in `/resume`) |
| pull latest rules into a project | `ai regen` -> commit the diff |
| add a rule / skill / agent / command / MCP server | `ai add <kind> <name> [--library]` -> fill the TODOs -> `ai validate` -> commit -> push; other machines: `git pull && ai sync` |
| adopt an MCP server someone published | save their JSON snippet, `ai import-mcp <file>` (strips pasted secrets), then `ai wire <profile> --mcp <name>` |
| see what already exists | `ai list` |
| check this machine | `ai verify` - regenerates everything into a scratch home and compares it file by file with yours, per tool and feature; lists what a tool cannot receive (`gap`); exits 1 on a stale file or a tool that would fail to start |

## Layout

```
core/       always-on: rules (identity, workflow, handoff, quality, git, security), skills, subagents, commands, hooks, mcp, permissions
library/    opt-in: rules/{task,stack,infra}, skills, subagents, mcp - selected per project by a profile
profiles/   python-api, react-app, fullstack-ts, data-ml, infra-terraform, reverse-engineering (lists of library items)
templates/  files dropped into a project: project rule, HANDOFF.md skeleton (the branch index; each branch's handoff goes to `handoffs/<branch>.md`)
engine/     ai.mjs (every `ai` command) - wrapped by ./ai.ps1 and ./ai.sh; tools.json lists the tools; config.json pins rulesync
bootstrap/  new-machine installers, secrets.example.env
local/      gitignored: secrets.env, machine.jsonc, overlay/
docs/       User-Guide.html (interactive team guide for non-developers) - read first; Start-Here.html (decision tree + flows); Agentic-Workspace-Atlas.html (reference);
            plain-language guide, how it works, design, file guide, project flow, deployed state, build notes, handbook (PDF)
```

## Rules of the house
1. Tool folders (`~/.claude`, `.cursor/`, `.github/`...) are **generated**. Edit `core/` or `library/`, never the outputs.
2. Bodies never name a tool. `ai validate` enforces it.
3. Generated files in projects are **committed** - cloud agents and teammates need nothing installed.
4. Secrets only as `${VAR}`; values live in `local/secrets.env`.
5. Every MCP server a harness should have must be declared here (the generator replaces tool MCP lists wholesale).

Engine: [rulesync](https://github.com/dyoshikawa/rulesync) (Node >= 22), pinned in `engine/config.json`; the engine refuses another version because each rulesync major changes what some tool receives. Change the pin only after diffing `ai sync` output on a scratch home. Harness ids: claude=`claudecode`, codex=`codexcli`, gemini=`antigravity-cli`+`antigravity-ide`, copilot=`copilot`+`copilotcli`, cursor=`cursor`.

## How each tool gets everything

- **Commands** (`/plan`, `/shape`, `/ship`...): real commands in Claude Code, Cursor, Antigravity and Copilot in VS Code projects. Codex and Copilot CLI have no command files, so every command is also generated as a skill that runs only when called (`$plan` in Codex, `/plan` in Copilot CLI).
- **Hooks**: the guard (blocks destructive shell commands) and the slop check (reports aislop findings on lines just edited) are wired to each tool's own tool names in `core/hooks.jsonc`. Antigravity gets the guard only: it cannot pass a post-edit message back to the agent.
- **Permissions**: write shell rules as literal words optionally followed by ` *` (`git push --force *`). Codex drops any other glob, even a deny; the guard hook covers the few that cannot be written that way.
- **Gemini CLI**: rulesync has no target for it, so `engine/gemini_cli.mjs` writes its commands, subagents, MCP, hooks and policies. It reads the rules from `~/.gemini/GEMINI.md` and skills from `~/.agents/skills`.
- **Secret files**: tools whose permission settings cannot deny files by glob (Antigravity, Gemini CLI, Copilot) get `core/hooks/secret-file-guard.mjs`, which reads the patterns from `core/permissions.jsonc`.
- **Which tools exist** is data: `engine/tools.json`.
- `ai verify` names every remaining gap per tool; most are things a tool only supports per project (Cursor rules, Copilot MCP and permissions), which `ai init` / `ai regen` cover.
