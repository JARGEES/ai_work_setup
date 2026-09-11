---
name: db-migration
description: "Create, review, and safely apply a database schema migration with rollback. Use when adding or changing tables, columns, indexes, or constraints."
targets: ["*"]
---

# Database migration

## Before writing
1. Identify the migration tool (Alembic, Django, Prisma, Flyway, Knex, golang-migrate...) and how the project runs it - check `AGENTS.md`, `Makefile`, `package.json`, `pyproject.toml`.
2. Inspect the current schema for the affected tables (via the ORM models, an existing schema dump, or the `postgres` MCP server if configured). Note row counts for large tables.
3. Decide whether the change is **expand** (add nullable column, add table, add index) or **contract/rewrite** (drop, rename, type change, NOT NULL on existing data). Contract changes need a multi-step plan.

## Writing
- Generate with the project's tool, then read every line. Autogeneration misses defaults, constraints, and data backfills.
- One logical change per migration file. Name it descriptively.
- Provide the down migration. If a step is irreversible (data loss), say so in a comment and in the plan.
- Large tables: create indexes `CONCURRENTLY` (Postgres) or the equivalent; batch backfills; avoid table-level locks during business hours.
- Renames and type changes: expand -> dual-write/backfill -> switch reads -> contract, across separate deploys.

## Verifying
1. Apply on a fresh local database from zero: all migrations run cleanly in order.
2. Apply the down migration, then up again.
3. Run the test suite. Add or update tests for the model/schema change.
4. If the ORM has a drift check (`alembic check`, `prisma migrate diff`), run it and expect no diff.

## Applying beyond local
- Never apply to a shared or production database from your session. Hand the reviewed migration to the pipeline or the user.
- Record in `HANDOFF.md`: migration id, what it does, verified steps, rollback path, and whether it has been applied anywhere.
