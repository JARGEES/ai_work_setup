---
description: "Rung 3: low-level design - exact contracts, files, failure modes, and ordered verifiable tasks"
targets: ["*"]
---

Use the feature-ladder skill, rung 3, together with the planning skill.

If a feature document exists at `docs/design/<slug>.md`, read its Shape and High-level design first and append the **Low-level design** section to it. If there is none and this is a small, self-contained change, write a standalone plan at `plans/<yyyy-mm-dd>-<topic>.md` and say that is what you did.

The section must contain: exact **Contracts** (signatures, schemas, endpoints, events - implementable without re-deciding anything), **Files** (path -> what changes), **Failure modes** (what breaks and what the system does about it), **Tasks** (ordered, each with the command that proves it, none touching more than about five files), and **Verification** (the checks that must all pass).

Read the code before planning against it. Delegate to `api-designer` if a contract changes and `dba` if the schema does. Show me the task list. Do not implement.

Goal (or feature document slug): $ARGUMENTS
