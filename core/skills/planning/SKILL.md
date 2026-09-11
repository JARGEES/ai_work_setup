---
name: planning
description: "Turn a goal into an ordered, verifiable implementation plan before writing code. Use for tasks touching several files, unclear scope, migrations, new features, or when the user asks for a plan."
targets: ["*"]
---

# Planning

A plan exists so that implementation is a sequence of small verified steps, and so that another agent could execute it. Write it to `plans/<yyyy-mm-dd>-<topic>.md` (create the folder if needed) unless the user asks for it inline.

## Before writing
- Read the code the change will touch. Identify the entry points, the data flow, and existing tests.
- Find how similar things are already done in this codebase and reuse that shape.
- List what you do not know. Resolve what you can by reading; ask the user only what only they can answer.

## Plan format

```markdown
# Plan: <topic>
goal: <one sentence>
scope: <what is in>  |  out of scope: <what is deliberately not touched>

## Approach
<3-8 lines: the shape of the solution and why this shape over the obvious alternative>

## Tasks
1. <small step> - files: <paths> - verify: <exact command / observation>
2. ...

## Risks
- <risk> -> <mitigation or how we'll detect it>

## Open questions
- <question> (blocks task N) 

## Definition of done
<the checks that must all pass; the behaviour the user should be able to observe>
```

## Rules for good tasks
- Each task is completable and verifiable on its own; the tree builds and tests pass after every task.
- Order tasks so the riskiest or most uncertain one comes first, after any pure setup.
- A task that would take more than ~30 minutes or touch more than ~5 files is two tasks.
- Verification is concrete: a command and its expected output, or a manual observation stated precisely.

## After writing
- Present the plan briefly (approach + task list). For large or debatable changes, wait for approval before implementing.
- While implementing, tick tasks off in the plan file and note deviations. The plan is a living document, not a contract.
