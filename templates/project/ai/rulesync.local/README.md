Machine-only overlay. Anything in this folder replaces the same-named file from `.rulesync/` or the
workspace core when generating, on this machine only. It is gitignored.

Typical contents:
- `mcp.jsonc` with a local database server or a server that needs a token only this machine has
- `rules/local.md` (root: false) with reminders specific to this machine

Regenerate after changes: `ai regen`
