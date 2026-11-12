---
name: add-tool
description: "Connect a new AI coding tool or surface to this workspace so rules, skills, commands, subagents, MCP, hooks and permissions reach it. Use when the user names a tool the workspace does not feed yet, or when a tool's file format changes."
targets: ["*"]
---

# Add a tool

Connect a new tool so everything in the workspace reaches it, and prove it. Run `ai tools` first: the tool may already be connected.

## Procedure
1. **Read the tool's own docs; do not answer from memory.** Find where it reads rules, skills, commands, subagents, MCP servers, hooks and permissions, at user level and project level. Find its names for the shell and file-edit tools, the JSON its hooks receive, how a hook blocks a call, and how a hook sends text back to the agent. Find how to run it from a terminal with a prompt.
2. **Find the generator target.** Look in the generator's README (`$(npm root -g)/rulesync/README.md`).
   - If there is a target: `ai add tool <name> --rulesync <target> --bin <binary> --label "<Name>" --install "<how to install>"`. It writes the entry in `engine/tools.json` and refuses a target that produces no files.
   - If there is none: write the entry in `engine/tools.json` by hand with `"rulesync": []`, and generate the files in the engine, following `engine/gemini_cli.mjs`. Call it from `cmdSync`, `regen` and `parityReport` in the same way.
3. **Wire the hooks.** In `core/hooks.jsonc`, add a block for the target with the tool's own tool names for `pre-tool-guard` and `aislop-check`. Add `secret-file-guard` if its permission settings cannot deny files by glob. If it reads hook answers differently, add the format to `deny` or `feedback` in `core/hooks/hook_payload.mjs`, and any new payload field to `editedFiles` or `extractCommand`. Add a test case per format to the hook test files.
4. **Fill the rest of the entry.** `surfaces` (every way to run it), `resume` (only if the docs show that a user command can use the name), `live.args` and `probes` if it can run from a terminal.
5. **Prove it.** Run `ai validate`, `ai sync`, `ai verify`, then `ai live-check <name>`. Every `gap` line in verify is something the tool cannot receive: tell the user each one. For surfaces a terminal cannot drive, say which by-hand checks remain.
6. **Commit** with the tests, and update the README's tool list.

## Stop conditions
- The tool has no hooks: the guards cannot reach it. Tell the user before connecting it; its own permission settings are then the only protection.
- The docs do not show the hook payload: log a real one with `ai live-check` before relying on it.

## Anti-patterns
- Editing the generated files in a tool's folder. The next sync overwrites them.
- Reporting a tool as working because its files exist. Only `ai live-check` or a by-hand check shows that.
- Copying the hook matchers of another tool without checking its tool names. A matcher that matches nothing fails silently.
