---
name: code-review
description: "Review a diff, branch, or PR for correctness, security, tests, and clarity, and report findings with file:line evidence. Use when asked to review, check, or critique code."
targets: ["*"]
---

# Code review

A review is a list of specific, verifiable findings ranked by severity - not a summary of the diff and not a style lecture.

## Scope the review
- Determine the target: uncommitted diff (`git diff`), a branch against its base (`git diff main...HEAD`), or a PR. State which one you reviewed.
- Read the whole change once for intent before hunting for problems. Read the surrounding code where the change plugs in.

## Look for, in this order
1. **Correctness** - logic errors, wrong edge cases (empty, null, boundary, concurrency, timezone, encoding), broken invariants, error paths that swallow or mis-handle failures.
2. **Security** - injection (SQL, shell, template), unvalidated input reaching a sensitive sink, secrets in code, authorization gaps, unsafe deserialisation, path traversal, SSRF.
3. **Tests** - is the new behaviour tested? Does a test actually exercise the change or just the happy path? Would the test fail if the change were reverted?
4. **Behavioural regressions** - callers of changed functions, changed defaults, changed public contracts (return type, raise vs return None), changed side effects on shared state, migrations without rollback.
5. **Clarity and simplicity** - misleading names, duplicated logic that already exists elsewhere in the codebase, unnecessary abstraction (a base class with one subclass, a wrapper that adds nothing, speculative config), dead code.
6. **Project conventions** - only where the project's rules or existing code are clearly violated.

## Report format

```
## Review: <target>  -  <n> findings (<n> high, <n> medium, <n> low)

### High
- `path/file.py:123` - <one-sentence claim>. <why it is wrong / concrete failing input>. Suggest: <fix>.

### Medium
...

### Low / nits
...

### Verified
<what you ran: tests, lint, build - and the result>
```

## Rules
- Every finding names a file and line and states a concrete failure scenario. "This could be cleaner" is not a finding.
- Distinguish confirmed (you reproduced or traced it) from plausible (you believe it but did not prove it). Label plausible ones.
- If you could not find a changed function's callers, write "callers not verified" instead of assuming there are none.
- Do not flag formatting, naming taste, or improvements unrelated to the change.
- Do not pad with praise or with restating what the code does.
- If you find nothing significant, say so plainly and list what you checked.
- Reviewing is read-only unless the user asked you to fix as well.
