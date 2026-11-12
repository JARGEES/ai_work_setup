# Project flow — how the workspace is executed inside a project

Walkthrough using a concrete example: a FastAPI + Postgres service called `billing-api`.
Assumes `~/ai` is cloned and `ai sync` has run once on this machine.

---

## Phase 0 — Before any project (once per machine)

```
ai sync
```
Writes core rules/skills/commands/MCP into each harness's user-scope folder. Effect: even in a random directory with no project setup, every harness already knows your identity rule, the handoff contract, and has `/handoff` + `/resume`. This is the safety net; the real work happens in project scope.

---

## Phase 1 — Attach the workspace to a project

### New or existing repo, same command
```
cd ~/code/billing-api
ai init --profile python-api
```

What `init-project` does, in order:

1. **Detects** the repo (git root, existing `AGENTS.md`/`CLAUDE.md`/`.cursor/` etc.). Existing tool files are **imported** into `.rulesync/rules/` (rulesync `import`) rather than overwritten, then flagged for you to reconcile.
2. **Copies templates** → `AGENTS.md` (header skeleton), `HANDOFF.md` (empty branch index), `.rulesync/` (empty tree), appends `.gitignore` lines (`.rulesync.local/`, `*.local.md`).
3. **Resolves the profile** `python-api` → copies the listed library items into the project:
   ```
   .rulesync/rules/task-implement.md   task-debug.md   task-review.md
   .rulesync/rules/stack-python.md     stack-fastapi.md   stack-sql.md
   .rulesync/rules/infra-docker.md     infra-github-actions.md
   .rulesync/skills/db-migration/      api-contract-testing/
   .rulesync/subagents/dba.md
   .rulesync/mcp.jsonc                 ← postgres server merged in, ${DATABASE_URL}
   .rulesync/.profile.lock             ← records profile name + source hashes (for refresh/diverge checks)
   ```
4. **Generates** with the three-root merge:
   ```
   rulesync generate --input-roots ~/ai/core  ./.rulesync  ./.rulesync.local  --targets "*"
   ```
5. **Prints** what to fill in: the `AGENTS.md` header (stack, run/test/lint commands, project conventions) and any `${ENV}` vars the MCP servers need.

### What the repo looks like afterwards

```
billing-api/
├── AGENTS.md                        ← YOU edit the header; the generator appends the merged rules below a marker
├── CLAUDE.md                        ← generated: "@AGENTS.md"
├── GEMINI.md                        ← generated (Gemini/Antigravity also read AGENTS.md; kept for older versions)
├── HANDOFF.md                       ← branch index (on main): shipped and parked branches
├── handoffs/<branch>.md             ← each branch's living handoff state
├── ai/rulesync/                     ← project canonical tree (commit)
├── ai/rulesync.local/               ← machine-only overlay (gitignored)
├── .agents/ skills/ agents/ hooks.json mcp_config.json  ← generated: Codex and Antigravity (commands arrive as call-only skills for Codex)
├── .claude/  skills→ agents/ commands/ settings.json     ← generated for Claude Code (skills as junction/copy)
├── .mcp.json                        ← generated: Claude Code + Copilot CLI MCP
├── .codex/  config.toml agents/ hooks.json rules/         ← generated for Codex
├── .cursor/ rules/*.mdc mcp.json commands/ hooks.json      ← generated for Cursor
├── .github/ copilot-instructions.md agents/ prompts/ hooks/ ← generated for Copilot (VS Code + coding agent)
└── .vscode/mcp.json                 ← generated for Copilot in VS Code
```

Everything marked *generated* is **committed**. `git add -A && git commit -m "chore: attach ai workspace (python-api)"`.

### Fill the AGENTS.md header (5 minutes, once)
```markdown
# billing-api
FastAPI service that issues invoices. Postgres 16, SQLAlchemy 2, Alembic, pytest.
## Run
make dev · make test · make lint · docker compose up db
## Conventions
- Money is Decimal, never float. All amounts in minor units.
- Every endpoint has a contract test in tests/contract/.
- Migrations: alembic revision --autogenerate, review by hand before commit.
<!-- ai-workspace:rules -->   ← generator writes merged rules below this line
```
Below the marker the generator appends the merged rule bodies (core → profile → project). Above it is yours.

---

## Phase 2 — Working: what each harness experiences

Open the repo in **any** harness. On startup it loads (in cascade):

```
user scope      ~/.claude/CLAUDE.md  or  ~/.codex/AGENTS.md  or ...        ← core (from sync)
project root    AGENTS.md (or CLAUDE.md → @AGENTS.md)                       ← header + merged rules
on demand       .agents/skills/*  (or .claude/skills/*)                     ← when a task matches a description
tools           .mcp.json / .codex/config.toml / .gemini/settings.json ...  ← github, filesystem, fetch, postgres
subagents       .claude/agents/* / .github/agents/* / .codex/agents/*
commands        /handoff /resume /plan /review /ship /migrate
hooks           session-end handoff check, post-edit format, pre-tool guard
```

Because the bodies are identical and only the container format differs, Claude Code, Codex, Gemini, Copilot and Cursor behave the same on this repo. Differences that remain are model quality and each harness's native abilities — not your instructions.

### A typical task
```
you:    /plan add proration when a plan changes mid-cycle
agent:  (planning skill) writes plans/2026-09-12-proration.md: tasks, risks, verify commands
you:    go
agent:  (tdd skill, stack-python + stack-fastapi rules) implements, runs make test, commits atomically per 40-git.md
        (dba subagent) reviews the Alembic migration
        (postgres MCP) checks the real schema
you:    /review
agent:  (code-review skill) findings with file:line evidence
```

---

## Phase 3 — Handoff: switching harness, machine, or time

### Leaving
```
you:    /handoff                      (or just close — the session-end hook reminds you if the handoff is stale)
agent:  runs the handoff skill:
          - reads git log/diff since last handoff, test status, open TODOs, the plan file
          - rewrites handoffs/feat-proration.md:
              updated: 2026-09-12T16:40  by: <harness>  branch: feat/proration  head: 3f9c1a2
              ## Goal        proration on mid-cycle plan change
              ## Status      service logic done + tested; migration written; endpoint wiring NOT started
              ## Decisions   prorate by seconds not days (see plan §2); store in minor units
              ## Tried & failed   daily proration → rounding drift in tests/test_proration.py::test_month_boundary
              ## Open questions   should downgrades refund immediately or credit next invoice? (asked user, no answer)
              ## Next steps  1) wire POST /subscriptions/{id}/change  2) contract test  3) alembic upgrade on staging
              ## Verify      make test && make lint && alembic check
              ## Danger zones  app/billing/proration.py (rounding), migrations/versions/0042_*.py
          - git commit -am "handoff: proration service done, endpoint wiring next" && git push
```

### Arriving — different harness, or different machine after `git pull`, or the web
```
you:    /resume
agent:  reads handoffs/feat-proration.md → runs the Verify commands → confirms head matches (or reports drift)
        → "State: service logic complete and green (42 tests). Endpoint wiring not started.
           One open question about downgrades blocks step 3, not step 1. Start step 1?"
```
No re-explaining. `ai connect` prints what to type per installed tool: `/resume` in Claude Code, `$resume` in Codex, `resume from the handoff file` in the others (Copilot and Antigravity have a built-in `/resume` that opens old sessions). Claude web and Codex cloud read the committed `AGENTS.md` and the branch's handoff file.

On `main`, `/resume` reads the index instead and lists each live branch's `updated:` line and Status from `git show origin/<branch>:handoffs/<branch>.md`. `/ship` writes the branch's final handoff and adds its entry to the index under **Shipped**.

### Two harnesses at the same time (optional, after review)
If `concord-mcp` is enabled in the profile, each agent claims files before editing; overlaps are flagged and they negotiate. Without it: split by directory and give each agent its own branch, and so its own `handoffs/<branch>.md`.

---

## Phase 4 — Keeping the project current

| Event | What you run | What happens |
|---|---|---|
| You improve a core rule in `~/ai` | `git -C ~/ai pull` (other machines) → in project: `ai regen` | Merged output regenerated; commit the diff. Until you regen, the project keeps the old committed version — deliberate, so a rule edit can't silently change a repo you're not looking at. |
| Library item updated (e.g. `stack/fastapi`) | `ai regen --refresh-profile` | Re-copies profile items from library; if you had locally edited one, `validate` reports it as diverged and asks. |
| Project needs a project-only rule | add `.rulesync/rules/<name>.md` → `regen` | Flows to every harness on next generate. |
| Project needs another MCP server | add to `.rulesync/mcp.jsonc` (or pick from `library/mcp`) → `regen` | All tool MCP files updated. |
| Machine-only tweak (local DB path, personal preference) | `.rulesync.local/…` → `regen` | Affects only this machine; never committed. |
| Change profile | `init-project --profile fullstack-ts` | Adds/removes items, keeps project-only files. |

CI hint for the project repo: a job that runs `regen --check` fails if committed outputs are stale relative to `.rulesync/` (so nobody hand-edits `.cursor/rules` and drifts).

---

## Phase 5 — Second machine / anywhere

```
laptop:   bootstrap/install → clone ~/ai → local/secrets.env → ai sync
          git clone billing-api → /resume            ← nothing else; the repo carries its own config
web:      open billing-api in Claude web or Codex cloud → "resume from handoffs/<branch>.md"
phone:    Tailscale SSH / Remote Control to desktop → claude → /resume
```

---

## Edge cases

- **Existing repo with its own CLAUDE.md / .cursorrules** — `init-project` imports them into `.rulesync/rules/` as project rules; you reconcile duplicates against core once.
- **Monorepo** — one `.rulesync/` at root with globs on stack rules (`globs: ["services/api/**"]`), or nested `.rulesync/` per package; generator emits nested `AGENTS.md`/`.cursor/rules` accordingly.
- **Team repo where others don't use this** — they see normal `AGENTS.md`, `.cursor/rules`, `copilot-instructions.md`; `.rulesync/` is just a folder to them. Only regen requires the tool.
- **A harness you don't have installed** — its files are still generated (cheap) so cloud/teammates get them; `sync` skips writing to its user scope.
- **Project without profile** — `init-project` with no `--profile` = `base` (core only).
