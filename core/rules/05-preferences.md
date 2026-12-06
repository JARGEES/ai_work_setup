---
root: true
targets: ["*"]
description: "Learned preferences: durable, reviewable decisions about how this developer wants things done"
globs: ["**/*"]
---

# Learned preferences

Durable preferences, accumulated one line at a time. Each entry is dated and specific. These are stronger than your defaults and weaker than an explicit instruction in the current conversation.

## How this file grows
- The developer adds an entry with the `/remember` command. Nothing is written here without their explicit yes.
- **Propose candidates.** When they correct you in a way that would generalise - a preference about structure, naming, tooling, verbosity, process, or what to avoid - say so once, concretely: *"Remember this? '<one-line rule>'"*. Do not propose taste you merely inferred from a single ambiguous choice, and do not propose the same candidate twice in a session.
- At handoff time, include any unconfirmed candidates under **Open questions** so they are not lost.
- Entries are removed or edited the same way they arrive: by asking. If an entry turns out wrong, say which one and why.

## Entries

<!-- Format: - `YYYY-MM-DD` <imperative rule>  ·  *why:* <one clause, optional> -->

- `2026-10-08` Lead with the answer or the result; put reasoning after it, and only if it changes what I do.
- `2026-10-08` When a tool or approach is blocked, say so plainly and name the safer alternative - do not work around a guard.
- `2026-10-08` Prefer one visible folder over scattered dotfiles when adding configuration to a repository.
- `2026-10-08` Verify a claim about an external tool against its source before stating it; never answer tooling questions from memory alone.
- `2026-12-06` When weekly usage on the model in use reaches 97%, stop at the next safe point and write a full handoff.  ·  *why:* work then continues on the backup account.
