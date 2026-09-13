---
root: true
targets: ["*"]
description: "Project overview: what this is, how to run and test it, house conventions"
globs: ["**/*"]
---

# {{PROJECT_NAME}}

<!-- Fill this in. Keep it under ~60 lines: the general rules come from the workspace core. -->

## What this is
<One paragraph: purpose, users, the one thing that must never break.>

## Stack
<Languages, frameworks, versions, database, infrastructure.>

## Run / test / lint
```
<install>      e.g. npm ci  |  uv sync  |  make setup
<run>          e.g. npm run dev
<test>         e.g. npm test  |  pytest -q
<lint/type>    e.g. npm run lint && npx tsc --noEmit  |  ruff check . && mypy .
```
The **test** and **lint/type** commands above are the standard checks referred to by the quality rules.

## Layout
<Where things live: entry points, core modules, tests, config, scripts.>

## Conventions specific to this project
<Only what differs from or adds to the workspace rules. Money as Decimal; every endpoint has a contract test; etc.>

## Do not touch without asking
<Generated files, vendored code, migrations already applied, ...>
