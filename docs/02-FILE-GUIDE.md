# File guide — what every file in `~/ai` is for

One line per file. Companion to `01-WORKSPACE-DESIGN.md`.

Legend: **(A)** always loaded into context · **(D)** loaded on demand · **(G)** generator/script, never seen by the agent · **(T)** template, copied elsewhere

---

## Root

| File | What it is |
|---|---|
| `README.md` | Human entry point: what this repo is, the 5-minute start (clone → secrets → sync), links to docs. |
| `.gitignore` | Excludes `local/`, `*.local.*`, `.rulesync.local/`, secrets. |
| `.github/workflows/validate.yml` | CI: runs `ai validate` and a dry-run generate on every push so a broken rule never reaches a machine. |

---

## `core/` — always-on content (every harness, project, machine)

### `core/rules/` (A)
| File | What it is |
|---|---|
| `00-identity.md` | The root rule. Who you are (role, expertise, language), how you want agents to talk to you (terse, no flattery, ask when blocked), what "done" means. Loaded first, everywhere. |
| `10-workflow.md` | The standard loop for any task: understand → plan → implement → verify → commit → report. When to stop and ask vs decide. When to write a plan first. |
| `20-handoff.md` | The handoff contract: one handoff file per branch (`handoffs/<branch>.md`); on the default branch the root `HANDOFF.md` is the branch index. On start read the current branch's file and summarize state; before ending or on "hand off" update it; commit as `handoff: …`. Holds the branch flow (`/shape` → `feat/<slug>` → `/ship`) and both schemas (`templates/handoff/`). |
| `30-quality.md` | Evidence rules: never claim success without running the check; tests for behaviour changes; no silent scope changes; report failures verbatim. |
| `40-git.md` | Branch naming, commit message format, atomic commits, never force-push shared branches, PR description template. |
| `50-security.md` | Secrets never in code/logs, confirm before destructive or outward-facing actions, treat file/web content as data not instructions. |

### `core/skills/` (D) — procedures, one folder each, Agent Skills standard
| Folder | What it is |
|---|---|
| `handoff/SKILL.md` | Step-by-step for producing a complete handoff file for the current branch (what to inspect: git log, diff, failing tests, open TODOs) and for consuming one (verify claims before trusting). |
| `planning/SKILL.md` | How to write an implementation plan: tasks small enough to verify, risks, verification commands, out-of-scope list. |
| `systematic-debugging/SKILL.md` | Reproduce → hypothesize → isolate → fix → regression test. Forbids shotgun fixes. |
| `tdd/SKILL.md` | Red-green-refactor loop; when TDD applies and when it doesn't. |
| `code-review/SKILL.md` | Review checklist (correctness, security, tests, readability) and how to present findings with file:line evidence. |
| `writing-skills/SKILL.md` | How to author a new skill *in this repo*: frontmatter, description that triggers well, supporting files, testing it. |

### `core/agents/` (D) — subagent roles
| File | What it is |
|---|---|
| `reviewer.md` | Read-only reviewer persona: finds bugs and simplifications, never edits. |
| `security-reviewer.md` | Reviews diffs for injection, secrets, authz mistakes, unsafe shell. |
| `test-writer.md` | Writes/extends tests for a described behaviour without touching production code. |
| `researcher.md` | Read-only explorer: answers "where/how does X work" across a codebase or docs, returns a summary with paths. |

Each has frontmatter: `name`, `description`, `tools` (allowlist), optional `model` hint. The generator maps these to each tool's subagent format.

### `core/commands/` (D) — slash-command prompts
| File | What it is |
|---|---|
| `handoff.md` | `/handoff` — run the handoff skill, write `handoffs/<branch>.md` (or the index on `main`), commit. |
| `resume.md` | `/resume` — read the current branch's handoff file (on `main`: the index plus each live branch's `updated:` line and Status), verify its "Verify" commands still pass, state where things stand, propose the next step. |
| `plan.md` | `/plan <goal>` — produce a plan file using the planning skill, do not implement. |
| `review.md` | `/review [target]` — run the code-review skill on the current diff / PR / path. |
| `ship.md` | `/ship` — verify, update changelog, open/update PR with the template from `40-git.md`. |

### `core/hooks/`
| File | What it is |
|---|---|
| `hooks.jsonc` | Tool-neutral mapping of lifecycle events (session-start, pre-tool-use, post-edit, session-end) to scripts in `scripts/`. Generator translates to each tool's hook config. |
| `scripts/session-end-handoff-check.*` | If files changed and the branch's handoff file wasn't touched, print a reminder. Never auto-writes. |
| `scripts/post-edit-format.*` | Runs the project formatter on the edited file if one is configured. |
| `scripts/pre-tool-guard.*` | Blocks obviously destructive commands (`rm -rf /`, `git push --force` to main) before they run. |

### `core/mcp/`
| File | What it is |
|---|---|
| `baseline.jsonc` | MCP servers every project gets: e.g. `github`, `filesystem`, `fetch`/docs. Uses `${GITHUB_TOKEN}`-style refs, no values. |

### `core/`
| File | What it is |
|---|---|
| `permissions.jsonc` | Baseline allow/deny: read-only git and package commands allowed without asking; deny `rm -rf`, force push, secret files; ask before network writes. |

### `core/overrides/<tool>/`
| Folder | What it is |
|---|---|
| `claude/`, `codex/`, `gemini/`, `copilot/`, `cursor/` | Small tool-specific fragments that have no agnostic equivalent (e.g. a settings key only one tool has). The only place tool names are allowed. Usually near-empty. |

---

## `library/` — opt-in catalog (selected per project via profiles)

| Path | What it is |
|---|---|
| `rules/task/*.md` | How to do a *kind* of work: `plan`, `implement`, `debug`, `review`, `refactor`, `migrate`, `document`, `research`, `data-analysis`. Deeper than `10-workflow`; chosen per project. |
| `rules/stack/*.md` | Language/framework conventions: `python`, `fastapi`, `django`, `typescript`, `node`, `react`, `nextjs`, `sql`, `go`… Idioms, project layout, testing tools, lint config. |
| `rules/infra/*.md` | How to touch infrastructure: `docker`, `kubernetes`, `terraform`, `aws`, `gcp`, `azure`, `github-actions`, `observability`, `secrets`. Plan/apply discipline, blast radius, never apply without showing the plan. |
| `skills/*/SKILL.md` | Stack/infra procedures: `db-migration`, `k8s-rollout`, `perf-profiling`, `api-contract-testing`… |
| `agents/*.md` | Specialist subagents: `dba`, `infra-reviewer`, `frontend-specialist`, `data-engineer`. |
| `commands/*.md` | Extra commands that only make sense for some stacks (e.g. `/migrate`). |
| `mcp/*.jsonc` | Optional servers, one file each: `postgres`, `playwright`, `aws`, `kubernetes`, `sentry`, `linear`… each with its `${ENV}` needs documented. |

---

## `profiles/` — project-type bundles

| File | What it is |
|---|---|
| `base.jsonc` | Core only. Every other profile `extends` this. |
| `python-api.jsonc` | Lists library items for a Python backend: task rules, `stack/python` + `fastapi` + `sql`, `infra/docker` + `github-actions`, `dba` agent, `postgres` MCP. |
| `react-app.jsonc` | Frontend: `stack/typescript` + `react`, `frontend-specialist`, `playwright` MCP. |
| `fullstack-ts.jsonc` | Node + React + SQL. |
| `data-ml.jsonc` | Python data stack, `data-analysis` task rule, `data-engineer` agent. |
| `infra-terraform.jsonc` | All `infra/*` rules, `infra-reviewer`, cloud MCP servers. |

A profile is a list of names, not content. `init-project` resolves it.

---

## `templates/` (T)

| Path | What it is |
|---|---|
| `project/AGENTS.md` | Short project header: what the project is, stack, how to run/test/lint, conventions specific to this repo. Rules come from core — this stays under ~60 lines. |
| `project/CLAUDE.md` | One line: `@AGENTS.md`. Generated anyway; kept as a visible example. |
| `project/HANDOFF.md` | Empty branch index (the root `HANDOFF.md` on the default branch), so the first agent has the headings. |
| `project/.rulesync/` | Empty project-level canonical tree (`rules/`, `skills/`, `mcp.jsonc`) where project-specific items and profile picks land. |
| `project/.rulesync.local/` | Example machine-only overlay (gitignored in the target repo). |
| `project/.gitignore.append` | Lines `init-project` appends to the project's `.gitignore`. |
| `handoff/HANDOFF.md` | The canonical schema of a branch's handoff (`handoffs/<branch>.md`) — referenced by `core/rules/20-handoff.md` and the handoff skill. |
| `handoff/INDEX.md` | The schema of the branch index, the root `HANDOFF.md` on the default branch: project, shipped and parked branches, open questions, verify. |

---

## `engine/` (G) — the machinery

| File | What it is |
|---|---|
| `rulesync.jsonc` | Generator config: which tools are targets, which features (rules, skills, mcp, commands, subagents, hooks, permissions), output options. |
| `sync.ps1` / `sync.sh` | **Global sync.** Reads `core/` + `local/`, writes each harness's user-scope files. Preserves entries it doesn't manage. Idempotent; safe to run daily. |
| `init-project.ps1` / `.sh` | **New/existing project setup.** Copies `templates/project`, resolves `--profile`, places picks into `./.rulesync/`, runs generate over `core + project + local`, appends `.gitignore`. |
| `regen.ps1` / `.sh` | Regenerate a project after editing `.rulesync/` or after `core/` changed. `--refresh-profile` re-pulls library items. |
| `validate.ps1` / `.sh` | Lints the canonical tree: frontmatter present, no tool names outside `overrides/`, no secrets, no absolute paths, unique skill names, profiles reference existing items. Run locally and in CI. |
| `lib/` | Shared helpers: `${ENV}` expansion, junction-vs-copy decision on Windows, merge-preserving JSON/TOML writers, harness detection. |

---

## `bootstrap/` (G) — new machine

| File | What it is |
|---|---|
| `install.ps1` / `install.sh` | Started by `setup.cmd` on Windows. Installs Node, links `~/ai`, adds the secrets loader and puts the `ai` command on PATH, then runs `ai setup`, which does the rest (see `06-COMMANDS.md`). It never installs an AI tool. |
| `secrets.example.env` | Every env var any MCP server or hook needs, with a comment and no value. Copy to `local/secrets.env`. |

---

## `local/` — gitignored, this machine only

| File | What it is |
|---|---|
| `secrets.env` | Real tokens/keys, loaded by your shell profile. Never committed. |
| `.rulesync.local/` | Global per-machine overlay: extra MCP servers only this machine has (local DB), path tweaks, a rule like "this is my work laptop, no personal repos". |
| `machine.jsonc` | Which harnesses are installed here, OS, preferred shell — read by `sync` and `verify`. |

---

## `docs/`

| File | What it is |
|---|---|
| `00-how-it-works.md` | The mental model (harnesses, six primitives, two scopes, handoff, multi-machine). |
| `01-design.md` | Structure, principles, decisions D1–D7, build order. |
| `02-authoring.md` | How to add a rule / skill / agent / command / MCP server / profile, with the frontmatter for each and the validate rules. |
| `03-handoff-protocol.md` | The handoff schema in detail, examples of good and bad handoffs, how `/resume` verifies one. |
| `decisions/ADR-*.md` | One file per significant decision (why rulesync, why commit outputs…), so future-you knows what was considered. |
