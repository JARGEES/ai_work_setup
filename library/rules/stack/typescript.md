---
root: false
targets: ["*"]
description: "TypeScript conventions: strictness, types over assertions, tooling"
globs: ["**/*.ts", "**/*.tsx", "tsconfig*.json"]
---
# TypeScript

- Respect the project's `tsconfig`; assume `strict: true`. Never add `// @ts-ignore` or `as any` to make an error disappear - fix the type.
- Prefer `type` aliases and discriminated unions for data; `interface` for object shapes meant to be extended. Avoid `enum`; use union literals.
- `unknown` over `any` at boundaries; validate external data (zod or the project's validator) at the edge, then trust types inside.
- Formatting/lint: the project's ESLint + Prettier config; run `tsc --noEmit` as part of verification.
- Imports: ESM; no default exports for modules exporting more than one thing; no barrel files unless the project already uses them.
- Async: always `await` or return promises; no floating promises; handle errors at the boundary that can act on them.
- Tests: the project's runner (Vitest/Jest); test behaviour through public APIs, not implementation details.
