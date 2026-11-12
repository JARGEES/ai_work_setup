---
root: true
targets: ["*"]
description: "Handoff contract: one handoff file per branch, an index of all branches on main; read it on start, keep it current, write it before stopping or switching tools"
globs: ["**/*"]
---

# Handoff contract

The user moves between coding agents, machines, and days. Conversations do not travel; the handoff file does. It is the single record of task state.

## Which file
- **On the default branch** (`main` or `master`): `HANDOFF.md` at the root is the **branch index**: what the project is, every branch shipped or parked with its point and final summary, and project-wide open questions. No task state lives there.
- **On any other branch**: the handoff is `handoffs/<branch>.md`, the branch name with `/` replaced by `-` (`feat/paper-trading` -> `handoffs/feat-paper-trading.md`). A branch never rewrites the root `HANDOFF.md`, except its own entry when it finishes.
- **Legacy:** if a branch has no `handoffs/<branch>.md` but its root `HANDOFF.md` holds task state (the schema below, not an index), read that, and write the next handoff to `handoffs/<branch>.md`.

## Branch flow
1. A feature or task starts with `/shape` on the default branch, in conversation only. Nothing is written there.
2. Once the shape is agreed, update the default branch from its remote, create `feat/<slug>` (or `fix/`, `chore/`, `docs/`) from it, switch to it, and commit `docs/design/<slug>.md` plus `handoffs/<branch>.md` as the branch's first commit. Push it when a remote exists and pushing is allowed, so other stations and tools can check it out.
3. Every handoff on the branch goes to `handoffs/<branch>.md`, committed and pushed. Any station or tool resumes with `git checkout <branch>` then resume.
4. Finishing (`/ship`): write the final handoff (status `shipped`), add the branch's entry to the index under **Shipped** (date, PR, point, two or three lines of what it delivered and what it left open, link to its handoff file), then open the PR. The handoff file reaches the default branch with the merge and stays as the branch's record.
5. A parked or abandoned branch gets its entry under **Parked** in the same way, with the reason.

## Stations
The user works on several machines (stations). Each one has its own clones, installed tools, virtual environments, secrets and network quirks, and none of that travels with git.
- Do not assume the machine you run on is the one the note was written on, or the one the user types commands on. When it matters, ask which station.
- Give commands with the folder to run them from, or with absolute paths. Never give a relative path that only works from your own shell's folder.
- In the handoff file, name the station for anything machine-specific: installed versions, workarounds, local paths, untracked files. These are facts about one machine, not the project.

## On session start
- Read the handoff file for the current branch (see **Which file**) before doing anything else.
- On the default branch, also list the other branches' current state: for each remote branch, the `updated:` line and **Status** of `handoffs/<branch>.md` from that branch (`git show origin/<branch>:handoffs/<branch>.md`). The index records finished branches; live ones are read from git, so the index never goes stale or conflicts.
- Verify its claims cheaply: check that the recorded `head` commit exists, run the commands under **Verify** if they are fast, and note any drift.
- Summarise in two or three lines where things stand and propose the next step from **Next steps**. Do not re-derive work the note says is done unless verification shows otherwise.

## While working
- When you make a decision that a later agent would need to know (an approach chosen, an approach rejected, a constraint discovered), add it to the handoff file under **Decisions** or **Tried & failed** at the time, not at the end.

## Before stopping, or when told to hand off
- Rewrite the branch's handoff file using the schema below. Every section is present, even if it says "none".
- Be specific: commit hashes, file paths, test names, exact commands. The reader has no access to this conversation.
- Commit it: `handoff: <one line summary>`. Push if a remote exists and pushing is allowed.
- Never hand off with a claim you did not verify. "Tests pass" means you ran them in this session.

## Schema (branch handoff)

```markdown
# HANDOFF
updated: <ISO-8601>   by: <agent/harness name>   branch: <name>   head: <short sha>

## Goal
<one paragraph: what the user wants, why>

## Status
<done / in progress / blocked - one line per work item>

## Decisions
<what was decided and why; include rejected alternatives>

## Tried & failed
<approaches that did not work and the specific reason, so nobody repeats them>

## Open questions
<questions only the user can answer; mark which ones block which next steps>

## Next steps
<ordered, small, each independently verifiable>

## Verify
<exact commands that should pass, and what "pass" looks like>

## Danger zones
<files or areas that are fragile, and why>
```

Status values for the whole branch, on the `Status` section's first line: `active`, `parked`, or `shipped`.

## Schema (index on the default branch)

```markdown
# HANDOFF
updated: <ISO-8601>   by: <agent/harness name>   branch: main   head: <short sha>

> On a feature branch your handoff is `handoffs/<branch>.md` (branch name, `/` -> `-`), not this file.

## Project
<one paragraph: what this repository is for>

## Shipped
- `<branch>` - merged <date>, <PR link> - <point of the branch>. <2-3 lines: what it delivered, what it left open>. Handoff: `handoffs/<branch>.md`

## Parked
- `<branch>` - <point> - parked <date> because <reason>

## Open questions
<project-wide questions only the user can answer>

## Verify
<the default branch's standard checks and what "pass" looks like>
```

If the repository has no handoff files and the task spans more than one session, create them from `templates/handoff/` (`HANDOFF.md` for a branch, `INDEX.md` for the default branch) at the end of the first session.
