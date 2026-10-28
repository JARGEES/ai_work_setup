---
name: learn-style
description: "After a coding session, mine the user's own edits and corrections for coding-style patterns and propose rules or automated checks, each tagged global or this-project, walked through one by one before anything is written. Use when the user says learn my style, retro, what did you learn, or at the end of a long session."
targets: ["*"]
---

# Learn style

The best evidence of how the user wants code written is what they changed after you wrote it. This procedure turns that evidence into the cheapest durable fix - an automated check where the pattern is mechanical, a scoped rule where it is a judgement call - at the scope the user chooses: every future project, or this one. Nothing is written until the user has seen the exact text, where it goes, and what it changes.

## Procedure
1. **Collect evidence** from the session the user names (default: this one). Use every source that exists:
   - Corrections the user typed in the conversation ("don't do X", "we always Y").
   - The user's edits to code you wrote: `git log --format='%h %an %s' -30`, then for commits without the agent's co-author trailer that touch files an agent commit touched, `git show <sha>`. Uncommitted edits the user made since your last change show in `git diff`.
   - The user's own recent commits in the touched files, read as examples of the house style.
   - Findings the post-edit slop check reported and you then had to fix.
2. **Extract candidates.** A candidate is one pattern with **at least two** independent pieces of evidence, each cited as `file:line`, commit hash, or a quoted correction. One instance is taste, not a rule: drop it.
3. **Drop what is already covered.** Read `~/ai/core/rules/30-quality.md`, `~/ai/core/rules/60-style-*.md`, the matching `~/ai/library/rules/stack/<lang>.md`, the project's rule files, and its linter config. If an existing rule says it and was ignored, the finding is "rule not enforced", not a new rule.
4. **Tag a scope** on each candidate, as a default the user can change:
   - **global** when it is about the language or about code in general.
   - **project** when it names this project's modules, paths, domain terms, or a convention only this repository has.
   - **work** when it is about how the user wants to work, not how code looks: hand it to the remember command and drop it from this list.
5. **Pick the destination** from the scope and the kind of pattern:

   | Scope | Kind | Written to |
   |---|---|---|
   | global | one language | one line in `~/ai/core/rules/60-style-<lang>.md`. Create it once with `ai add rule style-<lang> --globs "<lang globs>" --desc "<lang> style learned from the user's corrections"` (for example `--globs "**/*.py"`) |
   | global | all languages | one line in `~/ai/core/rules/30-quality.md` |
   | global | mechanical | the rule line above, plus an offer to add the real check (lint rule, `.aislop/config.yml`, pre-commit) to the current project. There is no linter shared by every project |
   | project | judgement call | one line in the project's `ai/rulesync/rules/project.md` |
   | project | mechanical | a check in the project's own linter config, `.aislop/config.yml`, or pre-commit/CI. Default to the check |

6. **Present the list** - at most five, most impactful first - and wait:
   ```
   1. [global - Python] Use a module logger, never print()
      evidence: orders.py:10, users.py:9 (commit 85cf3c0)
   2. [project] Name repositories <Thing>Repo
      evidence: ...
   Keep which? You can change a tag ("make 2 global").
   ```
7. **Walk through each kept lesson, one at a time,** and wait for an answer to each before showing the next:
   ```
   Lesson 1 of 2 - global - Python
   Rule:      - Use a module-level logger (logging.getLogger(__name__)); never leave print() in committed code.
   File:      ~/ai/core/rules/60-style-python.md (new file; loads only for *.py)
   Reaches:   every project, on .py files. Tools without user-level file-scoped rules load it always, or only inside a project after ai regen.
   Example:   before  print("total computed", res)
              after   logger.debug("total computed: %s", res)
   Evidence:  orders.py:10, users.py:9 (commit 85cf3c0)
   Write it? yes / edit / skip / make it project-only
   ```
   On **edit**, show the revised rule and ask again. On a scope change, recompute File and Reaches and ask again. The text shown is the exact text that will be written.
8. **Write only what was confirmed in step 7.** One line each, imperative and testable. If one contradicts or narrows an existing line, edit that line and say so. For a check, add it and run it once to show it catches the cited evidence.
9. **Verify and hand back:** run `ai validate`, show the diff, then tell the user what each scope needs next:
   - global: `ai sync`, then commit and push `~/ai`; other machines pull and sync.
   - project: `ai regen` in the project, then commit there.
   Do not sync, commit or push yourself unless asked.

## Stop conditions
- No candidate reaches two pieces of evidence: say so, list what you looked at, write nothing.
- The evidence conflicts (the user did X in one place and not-X in another): ask which is intended; do not pick.
- A proposed rule would need more than one line to state: it is two rules or not yet understood. Split it or drop it.
- The user has not answered the walk-through for a lesson: do not write it.

## Anti-patterns
- Writing a rule from your own preference, or from a single ambiguous edit.
- Writing anything before the user confirmed that lesson's exact text in the walk-through.
- Showing a summary in the walk-through and writing different words.
- Restating a rule that already exists instead of asking why it was not followed.
- Prose rules for mechanical patterns a tool can catch every time.
- Vague rules ("write clean code", "be consistent"). If a reviewer cannot check it against a diff, it is not a rule.
- Putting a one-language lesson in an always-on file: it goes in its `60-style-<lang>.md`, which loads only for that language.

Adapted from the `retro` skill in mattpocock/skills (MIT).
