---
name: learn-style
description: "After a coding session, mine the user's own edits and corrections for coding-style patterns and propose rules or automated checks. Use when the user says learn my style, retro, what did you learn, or at the end of a long session."
targets: ["*"]
---

# Learn style

The best evidence of how the user wants code written is what they changed after you wrote it. This procedure turns that evidence into the cheapest durable fix - an automated check where the pattern is mechanical, a scoped rule where it is a judgement call - and writes nothing without the user's yes. It beats improvising because it refuses to generalise from one choice and it routes each lesson to the file that will actually enforce it.

## Procedure
1. **Collect evidence** from the session the user names (default: this one). Use every source that exists:
   - Corrections the user typed in the conversation ("don't do X", "we always Y").
   - The user's edits to code you wrote: `git log --format='%h %an %s' -30`, then for commits without the agent's co-author trailer that touch files an agent commit touched, `git show <sha>`. Uncommitted edits the user made since your last change show in `git diff`.
   - The user's own recent commits in the touched files, read as examples of the house style.
   - Findings the post-edit slop check reported and you then had to fix.
2. **Extract candidates.** A candidate is one pattern with **at least two** independent pieces of evidence, each cited as `file:line`, commit hash, or a quoted correction. One instance is taste, not a rule: drop it.
3. **Drop what is already covered.** Read `~/ai/core/rules/30-quality.md`, the matching `~/ai/library/rules/stack/<lang>.md`, the project's rule files, and its linter config. If an existing rule says it and was ignored, the finding is "rule not enforced", not a new rule.
4. **Classify and route** each surviving candidate:
   - **Mechanical** (a banned API, an import shape, a naming pattern, a file-location rule): propose a check, not prose - a linter rule in the project's own config, an `.aislop/config.yml` setting, or a pre-commit/CI step. Default to the check.
   - **Language-wide judgement call**: one line in `~/ai/library/rules/stack/<lang>.md`.
   - **Universal judgement call**: one line in `~/ai/core/rules/30-quality.md`.
   - **This project only**: the project's `ai/rulesync/rules/project.md`.
   - **How the user wants to work, not how code looks**: hand it to the remember command instead.
5. **Present at most five**, most impactful first, in this shape and wait:
   ```
   1. <one-line imperative rule or check>
      evidence: <ref>, <ref>
      goes to:  <file or check>
   ```
6. **Write only the approved ones.** One line each, imperative and testable. If one contradicts or narrows an existing line, edit that line and say so. For a check, add it and run it once to show it catches the cited evidence.
7. **Verify and hand back**: run the workspace validate command, show the diff, and tell the user to sync and commit. Do not sync or push yourself unless asked.

## Stop conditions
- No candidate reaches two pieces of evidence: say so, list what you looked at, write nothing.
- The evidence conflicts (the user did X in one place and not-X in another): ask which is intended; do not pick.
- A proposed rule would need more than one line to state: it is two rules or not yet understood. Split it or drop it.

## Anti-patterns
- Writing a rule from your own preference, or from a single ambiguous edit.
- Restating a rule that already exists instead of asking why it was not followed.
- Prose rules for mechanical patterns a tool can catch every time.
- Vague rules ("write clean code", "be consistent"). If a reviewer cannot check it against a diff, it is not a rule.
- Growing always-on files: language rules go in globbed stack files so they only load where they apply.

Adapted from the `retro` skill in mattpocock/skills (MIT).
