---
root: false
targets: ["*"]
description: "Secrets management across environments: where they live, how they are referenced, how they rotate"
globs: ["**/*"]
---
# Secrets management

- Source of truth is a secret manager (cloud KMS/Secrets Manager, Vault, 1Password, GitHub environment secrets) - never a file in git.
- Applications read secrets from the environment or a mounted file at runtime; code references names, never values.
- Local development uses a gitignored `.env`/`.env.local`; provide `.env.example` with every key and no values.
- Rotation: every secret has an owner and a documented rotation path; when adding a secret, add it to `.env.example` and the deployment config in the same change.
- If a secret leaks (committed, logged, pasted): rotate first, then clean history. Deleting the line is not a fix.
- Never print, echo, or include secrets in error messages, test fixtures, or handoff notes.
