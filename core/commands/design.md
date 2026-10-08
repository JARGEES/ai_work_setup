---
description: "Rung 2: high-level design - pieces, data flow, the load-bearing boundary, and the real alternatives"
targets: ["*"]
---

Use the feature-ladder skill, rung 2. Read the Shape section of the feature document first; if there is none, write a three-line shape inline and tell me you did.

Read the code the change will touch before proposing anything. Then append the **High-level design** section: Approach, Pieces, Data flow (a diagram only if it shows a mechanism prose cannot), Boundaries, Alternatives considered (at least two genuine options, each with why it could win and why not chosen), Risks.

Delegate to the `architect` subagent for structure and to the `skeptic` to attack the result. If the choice is contested or expensive to reverse, convene the full council with `/council` and record the outcome in the alternatives table.

Show me the approach and the alternatives table before going further. No implementation.

Feature (document slug, or a description): $ARGUMENTS
