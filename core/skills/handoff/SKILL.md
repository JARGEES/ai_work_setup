---
name: handoff
description: "Write or consume HANDOFF.md so another agent, tool, or machine can continue the task without re-explaining. Use when the user says hand off, resume, continue, pick up, or when a session is ending with work in progress."
targets: ["*"]
---

# Handoff

Two modes. Detect which one applies from the request: *producing* (ending, switching, "hand off") or *consuming* (starting, "resume", "continue", "where were we").

## Producing a handoff

Goal: a reader with **no access to this conversation** can continue in under two minutes.

1. Gather evidence - do not write from memory:
   - `git status --porcelain` and `git log --oneline -15`
   - `git diff --stat` (uncommitted) and, if `HANDOFF.md` exists, the previous `head` value so you can describe what changed since
   - Test / lint / build status: run the project's standard check if it is fast, otherwise state the last known result and when it was obtained
   - Any plan file referenced in the current `HANDOFF.md` or created this session
   - Open TODO/FIXME you introduced
2. Write `HANDOFF.md` at the repository root using the schema in `templates/handoff/HANDOFF.md` (or the one in the handoff rule). Rules for each section:
   - **Goal**: the user's intent in their words, plus the "why" if known. Stable across handoffs.
   - **Status**: one line per work item, each tagged `done`, `in progress`, or `blocked`. Every `done` must have been verified this session or carried forward from a previous verified handoff.
   - **Decisions**: what and why. Include alternatives rejected and the reason. Keep prior decisions; append new ones.
   - **Tried & failed**: the approach, the exact failure (error message, test name), and your diagnosis. This section saves the most time for the next agent.
   - **Open questions**: only questions a human must answer. Mark which next steps each one blocks.
   - **Next steps**: ordered, small, each one verifiable. The first one should be startable immediately.
   - **Verify**: exact commands and expected outcome. If a command currently fails and that is expected, say so.
   - **Danger zones**: fragile files or areas and why.
   - Header line: `updated` (ISO-8601 with timezone), `by` (your tool/model name), `branch`, `head` (short sha of the last commit).
3. Commit uncommitted work first if it is coherent and verified; otherwise leave it uncommitted and say so under **Status**. Then commit `HANDOFF.md`:
   `git add HANDOFF.md && git commit -m "handoff: <one line>"`. Push if a remote exists and pushing is permitted.
4. End with a three-line summary for the user: state, next step, blockers.

Do not pad. A good handoff is usually 40-80 lines.

## Consuming a handoff

1. Read `HANDOFF.md` fully.
2. Check the recorded `head` against `git log -1`. If they differ, run `git log <head>..HEAD --oneline` and note what happened since the note was written.
3. Run the **Verify** commands if they complete in under a minute or so; otherwise run the cheapest one. Compare with the recorded expectation.
4. Report in this shape, then wait for the user unless they already said to continue:
   - **State**: two lines.
   - **Drift**: anything that no longer matches the note (or "none").
   - **Blockers**: open questions that block the first next step (or "none").
   - **Proposed next step**: the first item from **Next steps**, or an amended one if drift requires it.
5. When you start work, update **Status** to mark the item `in progress`.

## Anti-patterns
- Writing "tests pass" without running them this session.
- Summarising the conversation instead of the state of the code.
- Omitting a section because it feels empty; write "none".
- Vague next steps ("finish the endpoint"); write what file, what function, what test proves it.
