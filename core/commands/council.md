---
description: "Convene several reviewers with conflicting mandates on one decision and synthesise where they split"
targets: ["*"]
---

Use the council skill.

1. State the decision as a question with at least two answers. If my request is vaguer than that, sharpen it and show me the question before convening.
2. Pick three to five seats - `architect` and `skeptic` always, then by relevance from `product-shaper`, `dba`, `infra-reviewer`, `frontend-specialist`, `api-designer`, `perf-profiler`, `security-reviewer`, `perf`/domain as available. Say which you chose and why.
3. Brief them in parallel with the same context and no knowledge of each other's answers.
4. Synthesise in the skill's format. Do not average: name where they split, what the disagreement is really about, what would settle it, then give one recommendation with the condition that would flip it.
5. Record the outcome in the feature document's alternatives table, and in the project's decision log if it changes direction.

If this decision is reversible in an afternoon, say so and give me a straight answer instead of a council.

Decision: $ARGUMENTS
