---
root: true
targets: ["*"]
description: "Git conventions: branches, commits, pull requests, and what never to do"
globs: ["**/*"]
---

# Git

## Branches
- Never commit directly to `main` or `master` unless the project rules explicitly allow it. Create a branch: `feat/<short-topic>`, `fix/<short-topic>`, `chore/<short-topic>`, `docs/<short-topic>`.
- One branch per task. Do not mix unrelated changes.

## Commits
- Commit after each coherent, verified step. Small commits are easier to review, revert, and hand off.
- Message format: `<type>: <imperative summary under 72 chars>` with types `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `handoff`. Add a body when the *why* is not obvious from the diff.
- Stage deliberately (`git add <paths>`), not `git add -A`, unless you have reviewed `git status` and everything listed belongs in the commit.
- Never commit secrets, credentials, `.env` files, or large generated artefacts. Check `git diff --cached` before committing.
- Never amend or rewrite a commit that has been pushed to a shared branch.

## Pull requests
- Title mirrors the commit convention. Body has: **What** (one paragraph), **Why**, **How verified** (exact commands and outcomes), **Risks / follow-ups**.
- Link the issue or plan file if one exists.

## Forbidden without explicit user permission in this session
- `git push --force` / `--force-with-lease` to any shared branch
- `git reset --hard`, `git checkout -- .`, `git clean -fd` on a tree with uncommitted work you did not create
- Deleting branches or tags on the remote
- Rewriting history on `main`/`master`
- Changing git config, hooks, or remotes
