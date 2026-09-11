---
root: false
targets: ["*"]
description: "Reviewing changes: follow the code-review skill; findings with evidence, ranked by severity"
globs: ["**/*"]
---
# Reviewing

- Use the code-review skill. Correctness and security before style. Every finding has `file:line` and a concrete failure scenario.
- Reviewing is read-only unless asked to fix. When fixing, address findings in severity order and re-run the checks.
- Delegate to the `reviewer` or `security-reviewer` subagent for an independent pass when the change is large or risky.
