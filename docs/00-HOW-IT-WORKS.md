# How the multi-harness setup works

This is the mental model behind everything in `C:\ai_workspace`. Read this before the repo reviews.

---

## 1. The pieces

### 1.1 Harnesses
A *harness* is a coding-agent product: a model + an agent loop + tool access + a config system.
Targets: **Claude Code**, **Codex** (CLI, desktop app, IDE extension), **Antigravity** (CLI + desktop), **Gemini CLI**, **GitHub Copilot** (CLI + VS Code), **Cursor**. The generator has no Gemini CLI target, so the engine writes those files itself. The list is data: `engine/tools.json`.
Each harness can run different models, but the harness — not the model — decides where config lives and what it reads.

### 1.2 The six primitives you feed a harness

| Primitive | What it is | Loaded when | Portable across harnesses? |
|---|---|---|---|
| **Instructions / rules** | Markdown always in context: coding standards, project facts, workflow rules | Every turn | **Yes** — `AGENTS.md` is read by Codex, Gemini, Copilot CLI, Cursor, OpenCode…; Claude Code reads `CLAUDE.md`, so `CLAUDE.md` just contains `@AGENTS.md` |
| **Skills** | Folder with `SKILL.md` (YAML frontmatter + instructions + optional scripts/templates) | On demand, when the task matches the skill's description | **Yes** — Agent Skills open standard (agentskills.io); ~40 products read the same folder format |
| **Tools (MCP servers)** | External capabilities: GitHub, databases, browsers, docs, your own APIs | When the agent calls them | **Yes** (protocol) — but each harness stores the server list in a different file/format |
| **Subagents** | Named specialist personas with their own prompt and tool allowlist (reviewer, DBA…) | When delegated to | **No standard** — Claude `.claude/agents/*.md`, Copilot `.github/agents/*.agent.md`, others vary or lack it |
| **Commands / prompts** | Reusable slash-command prompts (`/plan`, `/review`, `/handoff`) | When you type them | **No standard** — `.claude/commands`, `.cursor/commands`, `.github/prompts`, Antigravity workflows. Codex and Copilot CLI read none, so each command is also generated as a skill that runs only when called (`$plan` in Codex) |
| **Hooks + settings** | Lifecycle scripts (format-on-edit, pre-commit checks, session-end), permissions, default model | Automatically | **No standard** — per-harness JSON/TOML |

Rule of thumb: put knowledge into the **portable** primitives (rules, skills, MCP) whenever possible. Use a sync tool only for the rest.

### 1.3 Two scopes: global and project

```
GLOBAL (per machine, per user)              PROJECT (in the repo, travels with git)
~/.claude/  CLAUDE.md settings.json          AGENTS.md   CLAUDE.md (@AGENTS.md)   GEMINI.md
            skills/ agents/ commands/        .claude/  .codex/  .gemini/  .cursor/  .github/
~/.codex/   config.toml AGENTS.md skills/    .mcp.json (Claude)  .cursor/mcp.json  .vscode/mcp.json
~/.gemini/  settings.json GEMINI.md          .agents/skills/  (shared skills dir many tools now read)
~/.cursor/  mcp.json                         HANDOFF.md   handoffs/   specs/   (handoff + spec state)
~/.copilot/ config
```

Instruction files **cascade**: global → project root → subdirectory; closer files add detail or override.
*Personal preferences* go global. *Project facts and conventions* go in the repo.

---

## 2. Source of truth + sync (requirement 2: agnosticism)

Without tooling you maintain `CLAUDE.md`, `GEMINI.md`, `.cursor/rules/`, `copilot-instructions.md`… with the same content, and they drift.

The fix: **author once in a canonical folder, generate the rest.**

```
.agents/   (or .ruler/ or .rulesync/ — depends on which tool we pick)
├── agents.json        MCP servers + which integrations are enabled
├── rules/*.md         instructions
├── skills/*/SKILL.md  skills
├── agents/*.md        subagents
└── commands/*.md      prompts
        │
        │   agents sync   /   ruler apply   /   rulesync generate
        ▼
AGENTS.md  CLAUDE.md  GEMINI.md  .cursor/rules/*.mdc  .github/copilot-instructions.md
.mcp.json  .codex/config.toml  .gemini/settings.json  .cursor/mcp.json  .vscode/mcp.json
.claude/skills -> .agents/skills   .claude/agents/*.md   .github/agents/*.agent.md   ...
```

Two delivery styles:
- **Generate** (copy) — robust everywhere including Windows. Commit the outputs, or gitignore them and regenerate.
- **Symlink** — one file on disk, edits flow instantly. On Windows, file symlinks need Developer Mode (or admin); directory junctions always work.

The same mechanism runs at **global** scope (your `~/ai` dotfiles → `~/.claude`, `~/.codex`…) and at **project** scope (repo `.agents/` → repo tool files).

---

## 3. Handoffs (requirement 1)

Chat sessions are **per harness, per machine** and do not travel. Handoff state must therefore live **in the repo** (or on a server you control) — never only in the conversation.

### 3.1 Sequential handoff — stop in tool A, resume in tool B (or tomorrow, on another PC)
Floor: one handoff file per branch, `handoffs/<branch>.md` (`/` -> `-`), with a fixed schema; on the default branch the root `HANDOFF.md` is the index of shipped and parked branches:

```
## Goal                        ## Done so far (with commit hashes)     ## Decisions + why
## Tried and failed            ## Open questions                        ## Next steps (ordered)
## How to verify               ## Files touched / danger zones
```

Rules living in `AGENTS.md` (so every harness obeys): *read the branch's handoff file at start; update it before ending or when told to hand off; commit it.* A `/handoff` command makes this one word.

Richer: **ai-memory** — self-hosted server + hooks that record sessions automatically; typed handoffs claimed exactly once; a git-backed markdown wiki as the store. Works across machines when the server is reachable (e.g. a home box over Tailscale).

### 3.2 Concurrent handoff — two agents on the same repo at once
**concord-mcp**: an MCP server both agents connect to. They claim files, get warned on overlap, message each other, transfer ownership, and hand off with evidence. Optional; only needed for parallel work.

### 3.3 Spec artifacts as handoff
`spec-kit`-style `specs/<feature>/{spec,plan,tasks}.md` committed to the repo are durable state any harness can pick up. Plan in one tool, implement in another.

---

## 4. Content (requirement 3)

Layer the rules so nothing is repeated:

```
rules/
├── 00-general.md        how I like to work: verify before claiming, commit style, communication, no guessing
├── task/                how to do a KIND of work
│   plan.md  implement.md  debug.md  review.md  refactor.md  migrate.md  document.md
├── stack/               how to write in a language / framework
│   python.md  typescript.md  react.md  fastapi.md  ...
└── infra/               how to touch infrastructure
    docker.md  kubernetes.md  terraform.md  aws.md  ci-github-actions.md  secrets.md
```

A project's `AGENTS.md` then says: "FastAPI + React on AWS; apply stack/python, stack/react, infra/aws, infra/docker" (with a sync tool this is a list in config, not prose).

- **Skills** carry *procedures* (TDD loop, systematic debugging, PR description, release checklist).
- **Subagents** carry *roles* (security reviewer, DBA, infra reviewer).
- **Commands** carry *entry points* (`/handoff`, `/plan`, `/review`).
- **MCP** carries *reach* (GitHub, DB, browser, docs, cloud APIs).

---

## 5. Multiple computers / work from anywhere

Three things need to travel; each has a different mechanism:

| What | Where it lives | How it travels |
|---|---|---|
| **Global config** — your rules, skills, MCP list, subagents, commands | `~/ai`: a private git repo (dotfiles) | `git clone` + `./sync` on each machine; `git pull` + `./sync` to update |
| **Project config + handoff state** — `AGENTS.md`, `.agents/`, `HANDOFF.md`, `specs/` | the project repo | `git push` / `git pull` — automatic |
| **Secrets** — API keys, tokens MCP servers need | NOT in git: OS env vars, gitignored `.env.local`, or a password-manager CLI | Set once per machine; MCP configs reference `${VAR}` |

Things that do **not** travel and you should not depend on: chat sessions, harness caches, absolute paths (use `~` / `$HOME` and relative paths).

### 5.1 New machine bootstrap (target ≈ 10 minutes)
1. Install the harness CLIs you use (`npm i -g @anthropic-ai/claude-code @openai/codex @github/copilot`, Antigravity CLI `agy` from antigravity.google, Cursor) and log in to each.
2. `git clone <your ~/ai repo> ~/ai` then `bootstrap/install` (or `ai sync`) → writes `~/.claude`, `~/.codex`, `~/.agents`, `~/.gemini`, `~/.cursor`, `~/.copilot`.
3. Set secrets (env vars / `.env.local`).
4. `git clone <project>` → its config is already inside. Read the branch's `handoffs/<branch>.md`, continue.

### 5.2 Working from anywhere (no local install at all)
Because config is **repo-based**, cloud agents read it too:
- **Claude Code on the web** (claude.ai/code) — runs against your GitHub repo, reads `CLAUDE.md` / `AGENTS.md` and skills.
- **Codex cloud** (chatgpt.com/codex) — reads `AGENTS.md`.
- **GitHub Copilot coding agent** — assign it an issue; reads `.github/copilot-instructions.md`, `AGENTS.md`.
- **Cursor background agents**.

Plus: **GitHub Codespaces / devcontainer** for an identical environment from a browser, and **Tailscale SSH / Claude Code Remote Control** into your home PC to drive its local harnesses from a laptop or phone.

### 5.3 Windows notes
- Prefer *generate* mode over symlinks, or enable Developer Mode.
- Ship `sync` as both `sync.ps1` and `sync.sh` (Git Bash / WSL).
- Write hooks as node or python scripts (shell-agnostic), or provide both `.ps1` and `.sh`.

---

## 6. What you will be able to do once it is assembled

- Open **any** harness in **any** project on **any** machine and get the same rules, skills, tools and subagents.
- Say "hand off" → `handoffs/<branch>.md` written and committed → open another harness, another PC, or the web → "continue" → it picks up.
- Run two harnesses on one repo in parallel without stepping on each other.
- Choose the model per task type (long-context review, cheap refactors, deep design) without losing context.
- Bootstrap a new project (`AGENTS.md` + `CLAUDE.md` + `HANDOFF.md` + `.agents/`) with one command.
- Bootstrap a new machine with one clone + one sync.
- Fix a rule or skill once; every harness on every machine gets it on the next sync / pull.

---

## 7. A typical day

```
09:00  laptop, Claude Code:  "/resume"                         -> implements with TDD skill, commits
10:30  "hand off, switching to Codex for the migration"        -> handoffs/<branch>.md committed
10:35  Codex CLI, same repo: "$resume"                         -> same rules (AGENTS.md), same MCP servers
13:00  phone, Claude web on the repo: "review the PR against rules/task/review.md"
18:00  desktop at home: git pull -> gemini "continue"          -> the branch's handoff says exactly where things stand
```

---

## 8. Decisions this forces (record them in `_review/SYNTHESIS.md`)

1. Which sync engine (or our own thin script) → fixes the canonical folder layout.
2. `HANDOFF.md`-only vs `HANDOFF.md` + ai-memory server; concord-mcp yes/no.
3. Which methodology skills to adopt (superpowers subset) and whether to use spec-kit.
4. Baseline MCP servers (GitHub, filesystem, browser, docs, DB…) and how secrets get injected.
5. Where `~/ai` lives (private GitHub repo) and what the bootstrap script does.
