---
root: false
targets: ["*"]
description: "Debugging discipline: follow the systematic-debugging skill; never shotgun-fix"
globs: ["**/*"]
---
# Debugging

- Use the systematic-debugging skill: reproduce, read the evidence, state a hypothesis, test it, isolate, fix the cause, add a regression test.
- Record refuted hypotheses in `HANDOFF.md` under **Tried & failed** as you go.
- Stop after two refuted hypotheses with no strong third; report the evidence and ask.
- Never "fix" by widening a catch, adding a null check, or retrying without understanding why the bad state occurred.
