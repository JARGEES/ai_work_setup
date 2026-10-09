# engine

`ai.mjs` is the whole engine; `../ai.ps1` and `../ai.sh` are wrappers that make sure Node >= 22 is active.

| command | scope | what it does |
|---|---|---|
| `ai sync` | machine | stages `core/` (resolving `{{HOOKS_DIR}}` to an absolute path), layers `local/overlay/` if present, runs `rulesync generate --global` for the harnesses in `local/machine.jsonc` (default: all). |
| `ai init [dir] --profile p` | project | copies `templates/project`, imports pre-existing CLAUDE.md/.cursorrules/etc. into `ai/rulesync/rules/`, copies the profile's library items into `.rulesync/`, copies hook scripts to `ai/rulesync/hooks/`, appends `.gitignore`, then regenerates. |
| `ai regen [dir]` | project | `rulesync generate --input-roots <staged core> ./ai/rulesync ./ai/rulesync.local` for all targets. `--check` generates to a temp dir and diffs (CI). `--refresh-profile` re-copies library items (refuses if you edited them locally, unless `--force`). |
| `ai add <kind> <name>` | repo | scaffolds a rule/skill/agent/command/mcp/profile with correct path, frontmatter and TODO markers; `--library` for opt-in, `--profile p` also wires it, `--env` also updates `bootstrap/secrets.example.env`. No model involved. |
| `ai wire <profile>` | repo | adds existing library items to a profile (`--rules --skills --agents --commands --mcp`), refusing anything not in `library/`. |
| `ai import-mcp <file>` | repo | converts a vendor's published `{"mcpServers": {...}}` snippet into `library/mcp/`: normalises the name, and replaces every literal env value with `${VAR}` so a pasted key cannot be committed. |
| `ai list [--json]` | repo | the full inventory; `--json` for scripting. |
| `ai validate` | repo | frontmatter, skill naming, tool names in bodies, secrets, absolute paths, profile references, JSON validity. |
| `ai verify` | machine | table of what each harness can see in the home directory. |

Staging lives in `.build/` (gitignored). rulesync never reads `core/` directly.

Harness ids (rulesync targets): claude=`claudecode`, codex=`codexcli`, gemini=`antigravity-cli`, copilot=`copilot`+`copilotcli`, cursor=`cursor`; project scope also emits the cross-tool `agentsmd`.
