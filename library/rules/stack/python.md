---
root: false
targets: ["*"]
description: "Python conventions: modern tooling, typing, structure, testing"
globs: ["**/*.py", "pyproject.toml"]
---
# Python

- Python 3.11+ unless the project pins otherwise. Follow `pyproject.toml`; do not add tooling the project does not use.
- Type hints on all public functions; run the project's type checker (mypy/pyright) as part of verification.
- Formatting and linting: `ruff` (format + check) if present; otherwise the project's configured tools. Never reformat files you did not otherwise change.
- Structure: small modules, explicit imports (`from x import y`), no wildcard imports, no logic at import time.
- Errors: raise specific exceptions; never a bare `except:`; add context when re-raising (`raise ... from e`).
- State: no mutable default arguments (`def f(x=[])`), class-level mutable attributes, or module globals changed at runtime.
- Data: prefer `dataclasses`/`pydantic` models over dicts for structured data; `Decimal` for money; timezone-aware `datetime`.
- Tests: `pytest`; one behaviour per test; fixtures over setup code; parametrize edge cases; no network in unit tests.
- Dependencies: add via the project's tool (`uv add`, `poetry add`, or edit `pyproject.toml`) and update the lockfile in the same commit.
