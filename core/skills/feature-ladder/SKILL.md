---
name: feature-ladder
description: "Take a feature from a vague idea down to code through four rungs - shape, high-level design, low-level design, build - each appended to one durable document. Use when starting anything new, or when asked to shape, design, architect, or plan a feature."
targets: ["*"]
---

# The feature ladder

One document per feature, at `docs/design/<slug>.md`, that grows downward as the idea descends into code. Committed, so any agent on any machine can enter at any rung and see what was decided above it.

Four rungs, each with an entry condition and an exit artifact:

| Rung | Command | Answers | Exit when |
|---|---|---|---|
| 1 Shape | `/shape` | what problem, for whom, why now, what we are *not* doing | the one-pager reads true to the developer |
| 2 High-level design | `/design` | what the pieces are, how data moves, which boundary is load-bearing, what the 2-3 real alternatives were | one approach chosen with its trade-off stated |
| 3 Low-level design | `/plan` | exact contracts, schemas, files, failure modes, ordered tasks, verification | every task is small and independently verifiable |
| 4 Build | `/build` | the change itself | checks pass and the log records what actually happened |

**Do not skip upward rungs silently.** If asked to build something with no shape, either write a three-line shape inline and say you did, or stop and ask - whichever the size warrants. A one-hour fix does not need four rungs; say which you are skipping.

## Document format

```markdown
# <Feature name>
status: shaping | designing | planning | building | shipped
updated: <ISO date>   owner: <human>   rungs done: <1-4>

## 1. Shape
**Problem** <the pain, in the voice of whoever has it - not the solution>
**Who** <who hits this, how often>
**Why now** <what changed, or why this over the alternatives on the list>
**Done looks like** <observable behaviour, not tasks>
**Not doing** <explicit cuts - the most valuable line here>
**Open questions** <what only a human can answer>

## 2. High-level design
**Approach** <3-8 lines: the shape of the solution>
**Pieces** <components and what each owns>
**Data flow** <what moves where, and when - a diagram if it earns its place>
**Boundaries** <what must not leak across which line>
**Alternatives considered**
| Option | Why it could win | Why not chosen |
**Risks** <risk -> how we would detect it>

## 3. Low-level design
**Contracts** <signatures, schemas, endpoints, events - exact>
**Files** <path -> what changes>
**Failure modes** <what breaks, what the system does about it>
**Tasks** <ordered, each with its verify command>
**Verification** <the checks that must pass to call this done>

## 4. Build log
<append per session: what changed, what was verified, what moved to the handoff file>
```

## Rules per rung

**Shape** - plain language only; no component names, no technology. If you cannot state the problem without naming the solution, the shape is not done. The *Not doing* list is mandatory and must have at least one real entry.

**High-level design** - at least two genuine alternatives, each with a reason it could win. "Considered and rejected" with a straw man is worse than nothing. Name the one boundary the design actually hinges on. Convene the council (`/council`) here when the choice is contested or expensive to reverse.

**Low-level design** - contracts are exact enough to implement against without re-deciding anything. Every task carries the command that proves it. A task touching more than about five files is two tasks.

**Build** - follow the implement rules: small steps, tests alongside, tree green between steps, commit per task. Append to the build log as you go; move session state to the branch's handoff file (`handoffs/<branch>.md`), not into this file.

## Where this fits
The branch's handoff file carries *session* state (where we stopped, what to do next). This document carries *feature* state (what was decided and why). A project with its own planning system - a tasks/progress/decisions set - keeps that as the source of record; then this ladder feeds it rather than replacing it, and you say which you are using.
