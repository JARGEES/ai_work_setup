# HANDOFF
updated: 2026-11-14T12:00:00+02:00   by: Claude Code (claude-opus-5-5)   branch: feat/simplicity-and-contract-rules   head: 0302af3

## Goal
Adopt the generally useful parts of the user's infra team conventions (a Copilot instructions file and an `infra-code-review` agent, both from the Radware `qa_auto_common_py` repo) into the global setup, so every project gets them. Repo-specific parts (Robot Framework, Jenkins, Artifactory, POM UI stack, exception rules per execution context) stay out.

## Status
shipped. Fast-forwarded into `main` and pushed 2026-11-14, synced on the Danny PC.
- Rules and skill edits (0302af3) - done, `ai validate` ok, all test files pass.

## Decisions
- `core/rules/30-quality.md` gains "Simplicity" (6 lines) and "Changing existing code" (2 lines); `library/rules/stack/python.md` gains one "State" line; `core/skills/code-review/SKILL.md` gains contract and abstraction examples plus two rules ("callers not verified", no style nits). Wording was shown to and approved by the user on 2026-10-29.
- The premature-abstraction line says "interface or base class with one implementation" rather than "base class with one subclass": the existing line about classes that add no data or behaviour already covers empty subclasses.
- Rejected as global rules: a 20-30 line function limit and mandatory docstrings (team taste, not checkable against any diff); their logging levels (project-specific, and `logger.warn` is a deprecated alias of `logger.warning`); their Blockers/Concerns report format (equivalent to the existing High/Medium/Low).
- No `docs/design/` doc: the change did not go through `/shape`; it is eight rule lines.

## Tried & failed
none

## Open questions
- Running `ai init` / `ai regen` in the Radware repo may overwrite its committed `.github/copilot-instructions.md`, which that repo treats as its source of truth. Not checked how the engine handles an existing file. (blocks using the workspace in that repo)

## Next steps
1. On other stations: `git -C "$HOME\ai" pull --ff-only`, then `& "$HOME\ai\ai.ps1" sync`; `ai regen` in existing projects to pick up the Python line (library rule) and the new core lines.

## Verify
From `~/ai` on this branch:
- `./ai.sh validate` - expected: `validate: ok (1 warning(s))`; the warning is the pre-existing `20-handoff.md` length.
- `for t in engine/*.test.mjs core/hooks/*.test.mjs; do node $t; done` - expected: `all passed` for each.

## Danger zones
- `core/rules/30-quality.md` is always on in every tool; every line costs context in every session.
