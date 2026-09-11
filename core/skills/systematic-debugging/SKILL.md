---
name: systematic-debugging
description: "Find the actual cause of a bug before changing code: reproduce, hypothesise, isolate, fix, add a regression test. Use whenever something fails, errors, or behaves unexpectedly."
targets: ["*"]
---

# Systematic debugging

The failure mode to avoid is *shotgun debugging*: changing things until the symptom disappears. Every change without a hypothesis is a coin flip that also destroys evidence.

## Procedure

1. **Reproduce.** Get a deterministic reproduction: a failing test, a command, or exact steps. If you cannot reproduce it, that is the first task - gather logs, inputs, environment, and narrow until you can. Record the exact error text.
2. **Read the evidence before theorising.** Full stack trace, the code at each frame, recent commits touching those files (`git log -p --follow -5 <file>`), relevant logs. Most bugs are visible from the evidence alone.
3. **Hypothesise explicitly.** Write one sentence: "I believe X because Y." If you have several candidates, rank them by likelihood *and* by how cheaply each can be tested.
4. **Test the hypothesis without fixing yet.** Add a log line, an assertion, a narrower test, a `print` of the actual value. Confirm or refute. A refuted hypothesis is progress - record it.
5. **Isolate.** Shrink the failing case: fewer inputs, fewer steps, fewer components. Bisect over commits (`git bisect`) or over code paths when the history is long.
6. **Fix the cause, not the symptom.** If the fix is "catch the exception" or "add a null check", ask why the bad state arose and fix that instead, unless the check is genuinely the right contract.
7. **Prove it.** Add a regression test that fails without the fix and passes with it. Run the full relevant suite.
8. **Record.** In `HANDOFF.md` (if present) under **Tried & failed** for refuted hypotheses and **Decisions** for the fix rationale.

## Stop conditions
- Two distinct hypotheses tested and refuted, and no strong third candidate: stop, summarise the evidence, and ask the user.
- The fix requires touching an area marked as a danger zone or outside the task's scope: stop and ask.

## Heuristics
- What changed recently? (code, dependencies, data, environment, time)
- Does it fail in isolation or only in combination?
- Is the failing input what you think it is? Print it.
- Are you reading the code that actually runs? (stale build, wrong environment, cached module)
- Off-by-one, timezone, encoding, and mutability of shared state account for a large share of "impossible" bugs.
