---
root: false
targets: ["*"]
description: "SQL and database conventions: migrations, queries, safety"
globs: ["**/*.sql", "**/migrations/**", "**/alembic/**", "**/prisma/**"]
---
# SQL and databases

- Schema changes only through migrations, generated with the project's tool and reviewed by hand. Every migration has a working down/rollback or an explicit note why it cannot.
- Never edit an applied migration; add a new one.
- Queries: parameterised always - no string interpolation of values. Explicit column lists, no `SELECT *` in application code.
- Indexes accompany the queries that need them; check the plan (`EXPLAIN`) for anything touching large tables.
- Transactions around multi-statement writes; keep them short; no network calls inside a transaction.
- Destructive statements (`DROP`, `TRUNCATE`, `DELETE` without `WHERE`, mass `UPDATE`) require explicit user confirmation and a backup/rollback plan.
- Money as `NUMERIC`/`DECIMAL`, timestamps timezone-aware, IDs per the project's existing convention (do not introduce a second style).
