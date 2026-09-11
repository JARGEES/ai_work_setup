This folder is gitignored. It holds what belongs to THIS machine only:

- `secrets.env`     - real tokens, loaded by your shell profile (copy bootstrap/secrets.example.env)
- `machine.jsonc`   - `{ "name": "desktop", "harnesses": ["claude", "codex", "gemini", "copilot", "cursor"] }`
                      omit or leave `harnesses` empty to sync all five
- `overlay/`        - a rulesync source tree (rules/, skills/, mcp.jsonc ...) layered on top of core/ during `ai sync`;
                      e.g. an MCP server for a database that only exists on this machine
