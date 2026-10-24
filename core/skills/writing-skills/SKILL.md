---
name: writing-skills
description: "Author or improve a skill, rule, subagent, or command in this workspace so it stays tool-neutral and triggers correctly. Use when adding to core/ or library/."
targets: ["*"]
---

# Writing workspace content

Everything in `core/` and `library/` is a rulesync source tree: plain Markdown with YAML frontmatter, generated into each tool's format. Write for *every* harness at once.

## Scaffold first - do not hand-write the file

The workspace has a generator. Use it: it puts the file in the right place with correct frontmatter, wires profiles, updates the secrets example, and costs nothing.

```
ai add rule <name> [--library --group task|stack|infra] [--globs "**/*.py,..."] [--order 60]
ai add skill <name> [--library]
ai add agent <name> [--library] [--writes "tests only"]
ai add command <name>
ai add mcp <name> --cmd "npx -y pkg" | --url https://...  [--env TOKEN,OTHER]
ai add profile <name> [--extends base] [--rules a,b] [--agents c] [--mcp d]
ai wire <profile> --mcp x --agents y          # existing library items into a profile
ai import-mcp <file.json> [--name n]          # a vendor's published snippet -> library/mcp/
ai list                                       # what already exists - check before adding
```
Every kind takes `--desc "<one sentence>"`; `--library` makes it opt-in rather than always-on. Then fill in the `TODO` markers the stub leaves, which is the only part that needs judgement.

Run `ai list` before adding anything - the capability may already exist under a different name.

## Universal rules
- **Tool-neutral bodies.** Say "the agent", "you", "the tool". Never name a specific harness or model in a body. Tool-specific fragments go only in per-tool frontmatter keys or `core/overrides/`.
- **Frontmatter always includes** `description` (one sentence, states *when* to use it - this is what triggers on-demand loading) and `targets: ["*"]` unless deliberately narrowed.
- **One concern per file.** If a file needs two headings that could stand alone, split it.
- **Imperative and testable.** "Run the tests before claiming done" - not "it is good practice to test".
- **Short.** Rules under ~60 lines; skills under ~120 lines plus supporting files if needed. Always-on text costs context on every turn.
- **kebab-case** names for files and folders; two-digit prefix on `core/rules/` for ordering.
- **No secrets, no absolute paths, no machine names.**

## Rules (`rules/*.md`)
```yaml
---
root: true            # core: true (always in the root instruction file); library: false (referenced/modular)
targets: ["*"]
description: "..."
globs: ["**/*"]       # library stack rules: narrow to the file types they concern, e.g. ["**/*.py"]
---
```
Root rules are concatenated into `AGENTS.md`/`CLAUDE.md`. Non-root rules become modular files each tool loads by glob or on reference.

## Skills (`skills/<name>/SKILL.md`)
```yaml
---
name: <folder-name>
description: "What it does + when to use it. Include the trigger words a user would say."
targets: ["*"]
---
```
Body = a procedure the agent follows. Numbered steps, explicit stop conditions, anti-patterns. Supporting files (templates, scripts, examples) sit beside `SKILL.md` and are referenced by relative path.

## Subagents (`subagents/<name>.md`)
```yaml
---
name: <name>
targets: ["*"]
description: "Role, and when the main agent should delegate to it."
claudecode:
  model: inherit       # per-tool keys are allowed here
---
```
Body = the persona's system prompt: role, what it may and may not do, output format.

## Commands (`commands/<name>.md`)
```yaml
---
description: "One line shown in the command list"
targets: ["*"]
---
```
Body = the prompt executed when the user types `/<name>`. Use `$ARGUMENTS` for user input. Keep commands thin: point to a skill rather than duplicating it.

## Testing a change
1. `ai validate` - frontmatter, tool names, secrets, duplicates.
2. `ai sync` (global) or `ai regen` (project) and inspect one generated file per tool.
3. Open one harness and trigger it: a rule by starting a session, a skill by describing a matching task, a command by typing it.
4. For a new or changed skill, add or update `evals/<name>.eval.yaml`: at least one `activates:` task for a prompt that should pick it, one for a neighbour's prompt that should not, and one task that checks the outcome. Run `caliper validate` on it; run it against a model only with the user's go-ahead, since runs cost tokens (see `evals/README.md`).
5. Commit with `feat(core): ...` or `feat(library): ...`.
