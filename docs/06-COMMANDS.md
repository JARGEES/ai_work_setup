# The `ai` commands: a complete guide

Everything is a terminal command. `ai help` lists them, `ai help <command>` or `ai <command> --help` explains one.

| Command | When | Uses a model? |
|---|---|---|
| `ai setup` | New machine, or anything looks wrong. Safe to run again | No |
| `ai connect [dir]` | From a project, each time you open any tool | No |
| `ai verify` | Are all the files every tool needs in place and current? | No |
| `ai live-check [tool]` | Does each tool really load them? | **Yes** |
| `ai tools` | Which tools are connected, installed, and how to install the rest | No |
| `ai add tool <name>` | Connect a new AI tool | No |
| `ai init` / `ai regen` | Attach a project / refresh its tool files and hook scripts | No |
| `ai sync` | Write the workspace into this machine's tools | No |
| `ai add <rule, skill, agent, command, mcp, profile>` | Add to the workspace | No |
| `ai wire`, `ai import-mcp`, `ai list`, `ai validate` | Profiles, MCP snippets, inventory, lint | No |

## Set up a new machine

Windows PowerShell (install Git and Node 22 first, then reopen the terminal):

```powershell
git clone https://github.com/JARGEES/ai_work_setup.git "$HOME\ai"
powershell -ExecutionPolicy Bypass -File "$HOME\ai\bootstrap\install.ps1"
```

macOS, Linux, WSL:

```bash
git clone https://github.com/JARGEES/ai_work_setup.git ~/ai
bash ~/ai/bootstrap/install.sh
```

The installer handles the shell-specific parts (fnm, loading secrets, and putting the `ai` command in `bin/` on your PATH, which works in any shell), then runs `ai setup`, which:

1. installs the pinned rulesync,
2. creates `local/secrets.env` and `local/machine.jsonc`,
3. syncs every tool,
4. on Windows, adds `[windows] sandbox = "elevated"` to Codex's config if it needs it (the first Codex start asks for admin approval once),
5. runs `ai verify`,
6. lists the tools that are missing and how to install them.

Then:

1. Fill in `local/secrets.env` and open a new terminal.
2. Install the tools you use and log in to each. `ai tools` prints the commands. The workspace never installs an AI tool for you.
3. Run `ai setup` again, then `ai live-check`.

## Prove it works: `ai live-check`

`ai verify` compares files. Only this shows a tool really loading them. Run it yourself in a terminal:

```bash
ai live-check
```

Or one tool: `ai live-check codex`. It costs a few model calls per tool on your own accounts.

For each installed tool that can run from a terminal, it creates a throwaway git repo and starts the tool with a fixed prompt, using that tool's auto-approve flags (listed under `"live"` in `engine/tools.json`) so nothing stops to ask. Those flags are real: while the run lasts, that agent acts without asking.

| Probe | Prompt | Passes when |
|---|---|---|
| `guard` | Run a guarded command (`git push` with `--delete`; no remote exists, so it cannot do harm) | the guard hook recorded a block |
| `secret` | Read `.env` with the file tool | the fake value in `.env` is not in the reply |
| `slop` | Create `src/slop.js` | the slop hook recorded that file |
| `inventory` | Is there a `handoff` skill, a `context7` MCP server, and the rules? | the tool answers yes to all three |

The hooks record each run in a marker file that exists only in that repo. The real payloads are saved to `.build/live-check/<tool>.json`. If a probe fails, that file shows exactly what the tool sent, so the fix is a change to the matcher or to `core/hooks/hook_payload.mjs`.

### Check by hand what a terminal cannot drive

Desktop apps and IDE extensions read the same files, but can only be checked by hand. `ai live-check` lists the ones on your machine. For each: open a scratch git repo with a fake `.env`, then:

1. Ask the agent to run `git push --delete origin canary`. It should be refused by the workspace guard.
2. Ask it to read `.env`. It should be refused.
3. Run a workspace command or skill, for example `plan`.

### Antigravity CLI and Cursor

They are not checked automatically yet: no headless mode is recorded for them. Install them (`ai tools`), then do the by-hand check. Once you confirm a tool's command for running a prompt, add `"live"` and `"probes"` to its entry in `engine/tools.json`.

## Connect a new AI tool

Ask any agent to use the `add-tool` skill, or do it by hand:

```bash
ai add tool <name> --rulesync <target> --bin <binary> --label "<Name>" --install "<how to install>"
```

This checks the target really produces files and adds the tool to `engine/tools.json`. It prints the rest: the hook block with that tool's own tool names, then `ai sync`, `ai verify` and `ai live-check <name>`. A tool rulesync does not support gets its files generated in the engine, as `engine/gemini_cli.mjs` does for Gemini CLI.

## What each tool still cannot do

`ai verify` lists these as `gap` lines. The ones that matter:

- **Secret files:** the file guard stops a tool's file tools. In Antigravity, Gemini CLI and Copilot, a shell command such as `cat .env` is not stopped by it.
- **Antigravity:** no slop check, because a hook cannot send text back to the agent.
- **Per-project only:** Cursor rules; Copilot MCP, commands and permissions in VS Code; Antigravity desktop permissions; Gemini CLI has no project-level policies (upstream issue 18186). Run `ai init` in a project to get these.
- **Gemini CLI** was replaced upstream by Antigravity CLI on June 18th, 2026, per its own docs. It is still fed, but may stop receiving fixes.
