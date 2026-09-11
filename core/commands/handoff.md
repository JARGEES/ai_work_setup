---
description: "Write HANDOFF.md from the current state, commit it, and summarise for the user"
targets: ["*"]
---

Use the handoff skill in producing mode. Gather evidence from git and the test suite first; do not write from memory. Write `HANDOFF.md` at the repository root following the schema, commit it as `handoff: <one line>`, push if a remote exists and pushing is allowed, then give me a three-line summary: state, next step, blockers.

Additional context from me (may be empty): $ARGUMENTS
