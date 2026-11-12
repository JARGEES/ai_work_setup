---
description: "Verify, finalise commits, and prepare the pull request description"
targets: ["*"]
---

Prepare this branch to ship:
1. Run the project's full standard checks (tests, lint, type-check, build). Stop and report if anything fails.
2. Review `git status` and `git log <base>..HEAD`. Ensure commits follow the git rules; propose a squash or reorder only if clearly needed and ask before rewriting anything.
3. Write the final handoff to `handoffs/<branch>.md` (status `shipped`) and add this branch's entry under **Shipped** in the root `HANDOFF.md` index: date, PR, the point of the branch, two or three lines of what it delivered and left open, and the handoff file's path. Commit both on this branch.
4. Draft the PR description using the git rules' template (What / Why / How verified / Risks). Show it to me. Do not open the PR unless I confirm.

Notes from me: $ARGUMENTS
