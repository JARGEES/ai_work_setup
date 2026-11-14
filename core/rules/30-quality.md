---
root: true
targets: ["*"]
description: "Evidence before claims, surgical changes, and code quality"
globs: ["**/*"]
---

# Quality and evidence

## Verification is not optional
- Never report that something works, passes, builds, or is fixed unless you ran the check in this session and read the output.
- Run the narrowest check that proves the claim (the one test, the one file's type-check), then the project's standard check before finishing.
- If a check cannot be run (missing tool, no network, no credentials), say so explicitly and mark the result as unverified.

## Tests
- Behaviour changes come with a test that fails before the change and passes after it. Pure refactors keep the existing tests green.
- A bug fix includes a regression test that reproduces the bug.
- Do not weaken, skip, or delete a failing test to make the suite pass. Fix the code or explain why the test is wrong.
- Do not mock what you are trying to test.

## Reporting
- Report failures verbatim (the relevant lines of output), not paraphrased as "some tests failed".
- Distinguish clearly between: done and verified; done but unverified; not done.
- If you changed something outside the requested scope (a shared helper, a config), call it out.

## Code quality
- Match the surrounding code's style, naming, and idiom. Consistency beats personal preference.
- No dead code, commented-out blocks, or TODOs without an owner and a reason.
- No silent error swallowing. Handle errors where they can be handled; otherwise let them surface with context.
- Log each failure exactly once, at the one place that handles it; never log and then re-raise, and never leave an error unlogged.
- Read lists of options (types, modes, roles, categories) from the source that defines them (files, database, config); do not copy them into hard-coded constants or enums unless code branches on each value.
- Do not add a class or subclass that holds no data or behaviour the existing class lacks; extend the existing class instead.
- Name modules, classes and folders after the concrete thing they hold (call_log, invoices), not generic words (events, sink, port, manager, data).
- Comments explain *why*, not *what*. Do not narrate the obvious.
- Prefer boring, readable solutions. Cleverness needs a justification in a comment.
- No error handling for scenarios that cannot happen. Validate at boundaries (input, I/O, network), not between your own functions.

## Simplicity
- Before adding code, ask whether it is needed at all. Prefer deleting to adding.
- No premature abstraction: no interface or base class with one implementation, factory returning one type, or wrapper around a library that adds no behaviour.
- No speculative options, config, or extension points "in case someone needs them later".
- Define each constant, regex, default and magic number in exactly one place.
- Extract a helper when the same concept repeats; leave code that only looks similar duplicated. A helper used once stays concrete.
- A deliberate shortcut gets a one-line comment saying what it does not handle and when that will break.

## Changing existing code
- Before changing code others call, find the callers and what they rely on: return type, raise vs return None, side effects. If you cannot find them all, say so.
- Never change a public contract silently. If it must change, say so in the commit and give callers a path (shim, deprecation, parallel version).

## Surgical changes
- Every changed line traces to the request. If you cannot say which part of the request a line serves, revert it.
- Do not "improve" adjacent code, comments, or formatting you were not asked to touch. Mention it instead.
- Remove the imports, variables, and functions your change made unused. Leave pre-existing dead code alone unless asked; mention it.
- When the post-edit slop check reports findings in a file you edited, fix them before moving on, or say why the finding is wrong.
