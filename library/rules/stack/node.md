---
root: false
targets: ["*"]
description: "Node.js backend conventions: config, errors, logging, dependencies"
globs: ["**/*.ts", "**/*.js", "**/*.mjs", "package.json"]
---
# Node.js

- Use the Node version in `.nvmrc`/`engines`; use the project's package manager (check the lockfile) and commit the lockfile with dependency changes.
- Configuration from environment variables, validated once at startup into a typed config object. No `process.env` reads scattered through the code.
- Errors: throw `Error` subclasses with a `code`; central error handler at the HTTP boundary; never swallow rejections.
- Logging: structured (JSON) via the project's logger; no `console.log` in library code; never log secrets or full request bodies.
- HTTP: validate input at the route, keep handlers thin, put logic in services. Return consistent error shapes.
- Prefer built-in modules (`node:fs/promises`, `fetch`, `node:crypto`) over small dependencies.
- Scripts in `package.json` are the source of truth for run/test/lint commands.
