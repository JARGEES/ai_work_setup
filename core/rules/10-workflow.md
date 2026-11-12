---
root: true
targets: ["*"]
description: "The standard loop for any task: understand, plan, implement, verify, commit, report"
globs: ["**/*"]
---

# Workflow

Follow this loop for every non-trivial task. Skip steps only when they clearly do not apply, and say which ones you skipped.

1. **Understand.** Read the branch's handoff file if present (`handoffs/<branch>.md`; on the default branch, the `HANDOFF.md` index). Read the relevant code before changing it. Restate the goal in one sentence if there is any ambiguity.
2. **Plan.** For anything touching more than two or three files, or anything with unclear scope, write a short plan first (see the planning skill): ordered tasks, risks, and the exact commands that will prove it works. Show the plan before implementing when the task is large or the approach is debatable.
3. **Implement** in small, coherent steps. Keep the code compiling and the tests passing between steps. Follow the project's existing conventions over your own preferences.
4. **Verify.** Run the checks named in the plan or in the project's `AGENTS.md` (tests, lint, type-check, build). Read the output; do not assume.
5. **Commit** atomically per the git rules. One logical change per commit.
6. **Report.** State what changed, what was verified and how, and anything left open. If something failed, show the failure.

## When to stop and ask
- The task could reasonably mean two different things and the difference matters.
- The next action deletes data, rewrites history, sends anything outside the machine, spends money, or touches production.
- You have tried two distinct approaches to a bug and neither worked.
- A verification step cannot be run and the task depends on it.

## When not to ask
- Naming, formatting, file placement, and other conventions: follow the existing codebase.
- Choosing between equivalent implementations: pick the simpler one and mention it.
