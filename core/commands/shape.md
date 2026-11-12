---
description: "Rung 1: turn an idea into a sharp one-pager - problem, who, done, and what we are not doing"
targets: ["*"]
---

Use the feature-ladder skill, rung 1. Talk to me in plain language - no components, no technology.

Shape in conversation first and write nothing on the default branch. Once I agree the shape and the slug: update the default branch from its remote, create `feat/<slug>` (or the `fix/`/`chore/`/`docs/` prefix that fits) from it, switch to it, and commit there `docs/design/<slug>.md` and `handoffs/<branch>.md` (from `templates/handoff/HANDOFF.md`, Goal filled from the shape, status `active`). Push the branch if a remote exists and pushing is allowed. If we are already on a feature branch for this idea, write there.

The document gets the **Shape** section: Problem (in the voice of whoever has it), Who and how often, Why now, Done looks like (observable behaviour), **Not doing** (at least one real cut), Open questions.

Ask me what you cannot reasonably decide - but ask in one batch, not one question at a time. Delegate to the `product-shaper` subagent if you want an independent pass at cutting scope. Stop at the shape; no design, no code.

Idea: $ARGUMENTS
