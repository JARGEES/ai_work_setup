---
root: false
targets: ["*"]
description: "Terraform/OpenTofu conventions: plan before apply, state safety, module hygiene"
globs: ["**/*.tf", "**/*.tfvars", "**/*.hcl"]
---
# Terraform / OpenTofu

- Never `apply` or `destroy` without showing the user the plan and getting explicit approval in this session. Prefer the CI pipeline for applies.
- Remote state with locking; never edit state by hand; `state mv/rm/import` only with the user watching.
- Pin provider and module versions (`~>` at minor). Run `fmt`, `validate`, and the project's linter (`tflint`, `checkov`) before proposing.
- Variables have types, descriptions, and validation; outputs have descriptions; no hard-coded account IDs, regions, or ARNs.
- Small, single-purpose modules; environments differ by tfvars/workspaces, not by copied code.
- Anything named or tagged `prod`/`production`, and IAM/RBAC, networking, quotas: treat as high-risk - plan only, summarise blast radius, ask.
- A plan with `destroy` or `replace` actions is always called out explicitly with the resource list.
