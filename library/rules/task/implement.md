---
root: false
targets: ["*"]
description: "How to implement a planned change: small steps, tests alongside, conventions over preference"
globs: ["**/*"]
---
# Implementing

- Work from the plan (or write a three-line one if none exists). Take tasks in order; do not start the next until the current one is verified.
- Before editing a file, read it and the tests that cover it. Reuse existing helpers, patterns, and naming.
- Write or extend the test with the code, not after everything is done.
- Keep the tree green between steps: build/type-check/tests pass after each task; commit after each task.
- If the plan turns out wrong, stop, update the plan, and say what changed and why - do not silently improvise.
- Improve code only within the files you already touch; no drive-by refactors.
