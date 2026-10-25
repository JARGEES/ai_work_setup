---
root: true
targets: ["*"]
description: "Handoff contract: read HANDOFF.md on start, keep it current, write it before stopping or switching tools"
globs: ["**/*"]
---

# Handoff contract

The user moves between coding agents, machines, and days. Conversations do not travel; the file `HANDOFF.md` at the repository root does. It is the single record of task state.

## Stations
The user works on several machines (stations). Each one has its own clones, installed tools, virtual environments, secrets and network quirks, and none of that travels with git.
- Do not assume the machine you run on is the one the note was written on, or the one the user types commands on. When it matters, ask which station.
- Give commands with the folder to run them from, or with absolute paths. Never give a relative path that only works from your own shell's folder.
- In `HANDOFF.md`, name the station for anything machine-specific: installed versions, workarounds, local paths, untracked files. These are facts about one machine, not the project.

## On session start
- If `HANDOFF.md` exists, read it before doing anything else.
- Verify its claims cheaply: check that the recorded `head` commit exists, run the commands under **Verify** if they are fast, and note any drift.
- Summarise in two or three lines where things stand and propose the next step from **Next steps**. Do not re-derive work the note says is done unless verification shows otherwise.

## While working
- When you make a decision that a later agent would need to know (an approach chosen, an approach rejected, a constraint discovered), add it to `HANDOFF.md` under **Decisions** or **Tried & failed** at the time, not at the end.

## Before stopping, or when told to hand off
- Rewrite `HANDOFF.md` using the schema below. Every section is present, even if it says "none".
- Be specific: commit hashes, file paths, test names, exact commands. The reader has no access to this conversation.
- Commit it: `handoff: <one line summary>`. Push if a remote exists and pushing is allowed.
- Never hand off with a claim you did not verify. "Tests pass" means you ran them in this session.

## Schema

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

If the repository has no `HANDOFF.md` and the task spans more than one session, create one from `templates/handoff/HANDOFF.md` (or from the schema above) at the end of the first session.
