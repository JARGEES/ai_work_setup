# Workspace design — the agnostic general workspace

Status: **draft v1** (2026-09-11). Decisions marked ⚖️ are proposals awaiting confirmation.

---

## 0. Two repos, two jobs

| Repo | Purpose | Lifetime |
|---|---|---|
| `C:\ai_workspace` (this) | Research: cloned references, reviews, design docs | Until the workspace is stable; then archive |
| `~/ai` ⚖️ (private GitHub repo) | **The workspace.** Canonical content + engine + bootstrap. Cloned on every machine. | Permanent, versioned |

Everything below describes `~/ai`.

---

## 1. Principles (the agnosticism discipline)

1. **Tool folders are build outputs.** `~/.claude`, `~/.codex`, `~/.gemini`, `~/.cursor`, `~/.copilot` and every project's `.claude/`, `.cursor/`, `.github/` are never edited by hand. They are regenerated from the canonical tree.
2. **Canonical content is plain markdown + JSONC with frontmatter.** No tool-specific syntax in the body. If an engine dies, the content survives and only frontmatter needs a rewrite.
3. **Prefer portable primitives.** Knowledge goes into rules, skills, and MCP first (open standards). Subagents, commands and hooks are used where they add real value, knowing they are generated per tool.
4. **Tool-neutral language.** "The agent", "the assistant", never "Claude" or "Codex" inside rule/skill bodies. Tool-specific text lives only in `core/overrides/<tool>/`.
5. **Always-on is small; everything else is opt-in.** `core/` is loaded everywhere; `library/` is selected per project via `profiles/`.
6. **Generated outputs are committed in projects.** Cloud agents (Claude web, Codex cloud, Copilot coding agent) cannot run a generator. What they see is what is committed.
7. **Secrets never enter the repo.** MCP configs reference `${ENV_VAR}`; machine-specific values live in the gitignored `local/` overlay.
8. **Paths are portable.** `~` / `$HOME` / relative only. Scripts ship as `.ps1` + `.sh`; hooks are node or python.

---

## 2. Directory structure

```
~/ai/
├── README.md                        what this is, 5-minute start
├── core/                            ALWAYS-ON — every harness, every project, every machine
│   ├── rules/
│   │   ├── 00-identity.md           root rule: who I am, how I want agents to behave
│   │   ├── 10-workflow.md           loop: understand → plan → implement → verify → commit; when to ask
│   │   ├── 20-handoff.md            handoff protocol: handoffs/<branch>.md per branch, HANDOFF.md index on main
│   │   ├── 30-quality.md            testing, verification-before-claiming, no silent scope changes
│   │   ├── 40-git.md                branching, commit format, PR hygiene
│   │   └── 50-security.md           secrets, destructive ops, permission asks
│   ├── skills/                      procedures (Agent Skills standard)
│   │   ├── handoff/SKILL.md         produce/consume the branch's handoff file
│   │   ├── planning/SKILL.md        write plans (tasks, risks, verification)
│   │   ├── systematic-debugging/    hypothesis → reproduce → isolate → fix → regression test
│   │   ├── tdd/                     red-green-refactor loop
│   │   ├── code-review/             review checklist + evidence
│   │   └── writing-skills/          how to author a new skill in this repo
│   ├── agents/                      subagent roles (tool-neutral frontmatter: name, description, tools, model-hint)
│   │   ├── reviewer.md
│   │   ├── security-reviewer.md
│   │   ├── test-writer.md
│   │   └── researcher.md
│   ├── commands/                    entry points
│   │   ├── handoff.md               /handoff  — write handoffs/<branch>.md + commit
│   │   ├── resume.md                /resume   — read the branch's handoff (index on main), summarise, propose next step
│   │   ├── plan.md                  /plan
│   │   ├── review.md                /review
│   │   └── ship.md                  /ship     — verify, changelog, PR
│   ├── hooks/
│   │   ├── hooks.jsonc              event → script mapping (pre-tool, post-edit, session-end…)
│   │   └── scripts/                 node/python; e.g. session-end → remind about the branch's handoff, post-edit → format
│   ├── mcp/
│   │   └── baseline.jsonc           MCP servers every project gets (github, filesystem, fetch/docs, memory?)  ${ENV} refs
│   ├── permissions.jsonc            allow/deny baseline (read-only git ok, no rm -rf, ask before push…)
│   └── overrides/                   the ONLY place tool names may appear
│       ├── claude/                  e.g. Claude-only settings keys
│       ├── codex/
│       ├── gemini/
│       ├── copilot/
│       └── cursor/
│
├── library/                         OPT-IN catalog — selected per project by a profile
│   ├── rules/
│   │   ├── task/                    plan, implement, debug, review, refactor, migrate, document, research, data-analysis
│   │   ├── stack/                   python, fastapi, django, typescript, node, react, nextjs, sql, go, ...
│   │   └── infra/                   docker, kubernetes, terraform, aws, gcp, azure, github-actions, observability, secrets
│   ├── skills/                      stack/infra-specific procedures (db-migration, k8s-rollout, perf-profiling…)
│   ├── agents/                      dba, infra-reviewer, frontend-specialist, data-engineer…
│   ├── commands/
│   └── mcp/                         optional servers: postgres, playwright/browser, aws, k8s, sentry, linear/jira…
│
├── profiles/                        named selections from library (JSONC: rules[], skills[], agents[], mcp[])
│   ├── base.jsonc                   = core only
│   ├── python-api.jsonc
│   ├── react-app.jsonc
│   ├── fullstack-ts.jsonc
│   ├── data-ml.jsonc
│   └── infra-terraform.jsonc
│
├── templates/
│   ├── project/                     dropped into a new/existing repo by init-project
│   │   ├── AGENTS.md                project header: stack, commands, conventions, pointers (kept short; rules come from core)
│   │   ├── CLAUDE.md                "@AGENTS.md" (generated — kept here for clarity)
│   │   ├── HANDOFF.md               empty branch index
│   │   ├── .rulesync/               project-local canonical tree (project rules, project MCP, chosen library items)
│   │   ├── .rulesync.local/         gitignored per-machine overlay (example only)
│   │   └── .gitignore.append
│   └── handoff/HANDOFF.md, INDEX.md the branch handoff and branch index schemas (referenced by core/rules/20-handoff.md)
│
├── engine/                          the sync machinery — thin wrappers around the chosen generator
│   ├── rulesync.jsonc               targets, features, output settings
│   ├── sync.ps1 / sync.sh           GLOBAL: core → ~/.claude ~/.codex ~/.gemini ~/.cursor ~/.copilot (what each tool supports globally)
│   ├── init-project.ps1 / .sh       PROJECT: templates + profile → ./.rulesync, then generate (core + project + local merged)
│   ├── regen.ps1 / .sh              PROJECT: regenerate after editing (same merge)
│   ├── validate.ps1 / .sh           frontmatter/schema checks, tool-name lint, secret scan  (also runs in CI)
│   └── lib/                         shared helpers (env expansion, junction-vs-copy, preserve unmanaged entries)
│
├── bootstrap/
│   ├── install.ps1 / install.sh     new machine: install CLIs, prompt logins, clone, sync, verify
│   ├── secrets.example.env          list of env vars MCP servers need (no values)
│   └── verify.ps1 / .sh             "does every harness see the rules?" smoke test
│
├── local/                           GITIGNORED — this machine only
│   ├── secrets.env
│   ├── .rulesync.local/             global per-machine overrides (paths, extra MCP servers)
│   └── machine.jsonc                which harnesses are installed here, OS, shells
│
├── docs/
│   ├── 00-how-it-works.md
│   ├── 01-design.md                 (this file)
│   ├── 02-authoring.md              how to add a rule / skill / agent / command / MCP server
│   ├── 03-handoff-protocol.md
│   └── decisions/ADR-*.md
└── .github/workflows/validate.yml   validate + dry-run generate on every push
```

---

## 3. How the two scopes materialize

### 3.1 Global (per machine) — `ai sync`
Reads `core/` (+ `local/.rulesync.local/`) and writes what each harness supports at user scope:

| Primitive | Claude Code | Codex CLI | Gemini CLI | Copilot CLI | Cursor |
|---|---|---|---|---|---|
| rules | `~/.claude/CLAUDE.md` | `~/.codex/AGENTS.md` | `~/.gemini/GEMINI.md` | `~/.copilot/` instructions | user rules (settings UI — limited) |
| skills | `~/.claude/skills/` | `~/.codex/skills/` | `~/.gemini/skills/` | `~/.copilot/skills/` | `~/.cursor/skills/` |
| MCP | `~/.claude.json` (user scope) | `~/.codex/config.toml` | `~/.gemini/settings.json` | `~/.copilot/mcp-config.json` | `~/.cursor/mcp.json` |
| commands | `~/.claude/commands/` | `~/.codex/prompts/` | `~/.gemini/commands/` | — | — |
| subagents | `~/.claude/agents/` | (project only) | — | — | — |
| hooks / perms | `~/.claude/settings.json` | `~/.codex/config.toml` | `~/.gemini/settings.json` | `~/.copilot/settings.json`, `hooks/` | — |

Exact paths are the generator's responsibility (rulesync encodes them; where rulesync lacks global support, `engine/lib` writes the file directly, **preserving entries it does not manage**). Empty cells = that harness has no user-scope file; those primitives reach it through the project scope.

### 3.2 Project — `ai init` / `ai regen`
```
generate --input-roots  ~/ai/core   ./.rulesync   ./.rulesync.local   --targets "*"
                        ^always-on  ^project+profile picks  ^machine-only (gitignored)
```
Later roots win per file (skills replaced as a unit; MCP merged by server name; hooks/permissions whole-file). Output: `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`/`.github/copilot-instructions.md`/`.cursor/rules/*.mdc`, `.agents/skills/` + per-tool skill bridges, `.mcp.json`/`.codex/config.toml`/`.gemini/settings.json`/`.cursor/mcp.json`/`.vscode/mcp.json`, `.claude/agents/`, `.github/agents/`, commands, hooks. **All committed** (principle 6), except anything derived from `.rulesync.local/`.

Why project scope carries the full set even though core is global: cloud agents and teammates get everything from the repo alone; global sync is a convenience for ad-hoc directories without a project setup.

### 3.3 Profiles
A profile is a list, not a copy:
```jsonc
// profiles/python-api.jsonc
{
  "extends": "base",
  "rules":  ["task/implement", "task/debug", "task/review", "stack/python", "stack/fastapi", "stack/sql", "infra/docker", "infra/github-actions"],
  "skills": ["db-migration", "api-contract-testing"],
  "agents": ["dba"],
  "mcp":    ["postgres", "playwright"]
}
```
`init-project --profile python-api` resolves it against `library/` and places the selected items into `./.rulesync/` (copy, so the repo is self-contained and cloud agents see it). `regen --refresh-profile` re-pulls updated library versions; local edits to a copied item are flagged as diverged by `validate`.

---

## 4. Handoff protocol (core)

- `core/rules/20-handoff.md` (always on): one handoff file per branch, `handoffs/<branch>.md` (`/` -> `-`); on the default branch the root `HANDOFF.md` is the branch index (`templates/handoff/INDEX.md`). At session start, if the current branch's file exists, read it before anything else and state where things stand; before ending, or when the user says "hand off", update it; commit it with message `handoff: <one line>`.
- `templates/handoff/HANDOFF.md` schema (a branch's handoff):
  ```
  # HANDOFF
  updated: <ISO date>  by: <harness/model>  branch: <name>  head: <sha>
  ## Goal
  ## Status (done / in progress / blocked)
  ## Decisions (what + why)
  ## Tried & failed (so the next agent does not repeat it)
  ## Open questions (for the human)
  ## Next steps (ordered, small)
  ## Verify (exact commands that should pass)
  ## Danger zones (files/areas to touch carefully)
  ```
- `core/commands/handoff.md` + `core/commands/resume.md` are the one-word entry points.
- `core/hooks` session-end hook: if the working tree changed and the branch's handoff file was not updated, remind (do not auto-write).
- Optional upgrades, decided after review: **ai-memory** server (automatic capture, cross-machine over Tailscale), **concord-mcp** (concurrent agents). Both plug in as MCP servers in `library/mcp/` and do not change the file protocol above, which remains the floor.

---

## 5. Authoring conventions

- kebab-case names; rules carry a two-digit prefix for load order inside `core/rules`.
- Every file has frontmatter with at least `description:`; rules add `targets: ["*"]` (or a tool list) and optional `globs:`; skills follow the Agent Skills spec (`name`, `description`, optional `license`, `allowed-tools`).
- One concern per file; ≤ ~150 lines for rules, skills may be longer with supporting files.
- Bodies are imperative and testable ("run X before claiming Y"), not aspirational.
- `validate` fails on: missing frontmatter, tool names in bodies outside `core/overrides/`, secrets, absolute paths, duplicate skill names.

---

## 6. Multi-machine flow

```
new machine:   bootstrap/install → clone ~/ai → fill local/secrets.env → ai sync → ai verify
daily:         git -C ~/ai pull && ai sync        (or a login hook)
edit a rule:   edit core/… → ai validate → commit/push  → other machines pull+sync; projects regen on next init/regen
project:       clone repo → everything already inside → read HANDOFF.md → work
cloud agent:   reads committed AGENTS.md / CLAUDE.md / skills / MCP from the repo — no install needed
```

---

## 7. Decisions ⚖️ (proposed defaults)

| # | Decision | Proposed | Alternatives kept in `_review` |
|---|---|---|---|
| D1 | Canonical format + generator | **rulesync** source format; `engine/` wraps it and fills global-scope gaps | amtiYo/agents (`.agents/`), ruler (`.ruler/`), own generator |
| D2 | Always-on vs opt-in | `core/` + `library/` + `profiles/` | single flat tree with `globs` |
| D3 | Generated outputs in projects | **committed** | gitignored + regenerate (breaks cloud agents) |
| D4 | Delivery mode | **copy/generate**; junctions for skill dirs on Windows | symlinks (needs Developer Mode) |
| D5 | Handoff floor | `HANDOFF.md` + `/handoff` `/resume` + session-end reminder hook | ai-memory / concord as optional upgrades (post-review) |
| D6 | Repo location | `~/ai` private GitHub repo | separate repos for core vs library |
| D7 | Secrets | `local/secrets.env` + `${ENV}` in MCP configs; loaded by shell profile | password-manager CLI (1Password `op run`) |

---

## 8. Build order (once D1–D7 are confirmed)

1. Scaffold `~/ai` tree + `engine/rulesync.jsonc` + `validate`.
2. `core/rules` (6 files) + handoff template/command/rule + `core/mcp/baseline.jsonc` + `permissions.jsonc`.
3. `ai sync` (global) → verify every installed harness sees identity + handoff rules.
4. `templates/project` + `ai init` → run on a throwaway repo → open it in Claude Code, Codex, Gemini, Cursor, Copilot and confirm identical behaviour → do a real handoff between two of them.
5. Import first `core/skills` from superpowers (subset), adapt language.
6. `library/` + first three profiles, mined from the cloned libraries (reviews happen here, per item).
7. `bootstrap/install` + CI validate. Test on a second machine.
