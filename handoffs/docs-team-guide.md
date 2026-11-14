# HANDOFF
updated: 2026-11-14T14:00:00+02:00   by: Claude Code (claude-opus-5-5)   branch: docs/team-guide   head: 2895d59

## Goal
A complete, interactive guide to the workspace for a team of non-developers ("vibe coders"): what everything is, how it works, and how to run all of it, in simple language, as one page they can open in a browser.

## Status
shipped. Fast-forwarded into `main` and pushed 2026-11-14.
- `docs/User-Guide.html` rewritten (2895d59) - done; checked in the browser at 375px and 1280px, light and dark: no console errors, no sideways scroll, tool picker, task finder, profile chooser, ladder, filters and copy buttons work.
- README layout line points to it as the first doc - done.

## Decisions
- Rewrote the existing `docs/User-Guide.html` instead of adding a fourth HTML doc - keeps one entry point and existing links; Start-Here and the Atlas stay as deeper references.
- Reference content (commands, skills, helpers, connections, `ai` commands, problems) is data in the page's script and rendered into cards - one list per kind makes search and the per-tool command syntax (`/plan` vs `$plan`) possible.
- A global "I use" tool picker rewrites every command example; choices and setup ticks persist in localStorage (wrapped in try/catch; the page works without it).
- Secret key names in the guide come from `core/mcp.jsonc` and `library/mcp/*.jsonc` (`GITHUB_TOKEN`, `DATABASE_URL`, `SENTRY_AUTH_TOKEN`, `EXTRA_FS_ROOT`); reading `bootstrap/secrets.example.env` is blocked by a deny rule and was not worked around.

## Tried & failed
none

## Open questions
- The core identity rule (`core/rules/00-identity.md`) tells agents they work with "an experienced developer", and `05-preferences.md` holds the owner's personal preferences. Should teammates who are not developers get a different identity rule (for example via `local/overlay/` or a team profile)? (blocks nothing in this branch)
- Teammates need read access to the private repo `JARGEES/ai_work_setup`; the guide says to ask the owner.
- Which skills Antigravity, Cursor and Gemini CLI let the user invoke with `/<skill>` (the guide shows `/learn-style` there) was not checked.

## Next steps
1. Share `docs/User-Guide.html` with the team (it opens from the file or from GitHub's raw view after download).
2. Decide the identity-rule question above.

## Verify
- `./ai.sh validate` - expected: `validate: ok (1 warning(s))` (pre-existing `20-handoff.md` length).
- Open `docs/User-Guide.html` in a browser: no console errors; picking Codex in "I use" turns `/plan` into `$plan` everywhere.

## Danger zones
- The guide restates facts that live elsewhere (`engine/tools.json`, `core/hooks.jsonc`, `core/permissions.jsonc`, profiles). When those change, update the matching array in the guide's script (`TOOLS`, `GUARD`, `PROFILES`, `MCP`, `AGENTS`, `SKILLS`, `COMMANDS`, `AI`).
