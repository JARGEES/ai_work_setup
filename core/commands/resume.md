---
description: "Read this branch's handoff file (or the branch index on main), verify it still holds, and propose the next step"
targets: ["*"]
---

Use the handoff skill in consuming mode. Read the handoff file for the current branch (`handoffs/<branch>.md`; on the default branch, the `HANDOFF.md` index plus each branch's live state), compare its recorded head with the current commit, run the Verify commands (or the cheapest one if they are slow), and report: State, Drift, Blockers, Proposed next step. Then wait for my go-ahead unless I say otherwise below.

Instruction from me (may be empty): $ARGUMENTS
