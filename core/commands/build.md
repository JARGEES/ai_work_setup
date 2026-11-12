---
description: "Rung 4: implement the planned tasks in order, verifying each, and append to the build log"
targets: ["*"]
---

Use the feature-ladder skill, rung 4. Read the feature document's Low-level design; if there are no tasks yet, stop and tell me to run `/plan` first.

Take the tasks in order. For each: implement the smallest coherent change, write or extend its test alongside, run that task's verify command, commit. Do not start the next task until the current one is verified. If the plan turns out wrong, stop, say what changed and why, and update the plan before continuing.

Append to the **Build log** as you go. Run the project's standard checks before you report done, and move session state to the branch's handoff file (`handoffs/<branch>.md`).

Feature (document slug), or specific tasks to do: $ARGUMENTS
