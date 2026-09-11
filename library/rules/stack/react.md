---
root: false
targets: ["*"]
description: "React conventions: components, state, data fetching, testing"
globs: ["**/*.tsx", "**/*.jsx"]
---
# React

- Function components and hooks only. One component per file, named exports, file name matches component name.
- State: keep it as local as possible; lift only when shared. Server data via the project's data layer (TanStack Query, RSC, SWR...), not ad-hoc `useEffect` fetches.
- Derive, do not duplicate: compute from props/state during render instead of syncing copies with effects.
- Effects are for synchronising with external systems only. If an effect only sets state, it is probably wrong.
- Styling: follow the project's system (Tailwind, CSS modules, styled-components). Do not mix.
- Accessibility: semantic elements, labels on inputs, keyboard reachability, alt text. Run the project's a11y lint if present.
- Tests: Testing Library - query by role/label, assert what the user sees, avoid testing implementation details. E2E with Playwright for critical flows.
- Performance: measure before memoising; `React.memo`/`useMemo` only with a demonstrated re-render problem.
