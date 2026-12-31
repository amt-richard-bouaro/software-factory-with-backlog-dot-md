---
id: TASK-2
title: Set up PostgreSQL with Drizzle and migrations
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T01:15:57Z'
field_updated_at:
  status: '2026-12-31T01:10:42.812Z'
  assignee: '2026-12-30T18:40:58.653Z'
  content: '2026-12-31T01:15:57.102Z'
labels:
  - rice
  - foundation
  - data
milestone: m-0
dependencies:
  - TASK-1
decisions:
  - decision-1
priority: high
type: chore
ordinal: 2000
workflow_history:
  - at: '2026-12-30T17:39:09Z'
    status: To Do
  - at: '2026-12-31T01:10:42Z'
    from: To Do
    status: In Progress
  - at: '2026-12-31T01:15:57Z'
    checked: {ac: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=100 I=1 C=1.0 E=1 → 100.0

- Reach: all persisted features need it
- Impact: enabler for every stored feature
- Confidence: first-party @nestjs/drizzle, well understood
- Effort: about a week incl. local Docker setup

Register the database with @nestjs/drizzle, add a migration workflow and a local Postgres via docker compose.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 docker compose starts a local Postgres
- [x] #2 Drizzle is registered and injectable in services
- [x] #3 npm scripts generate and run migrations
- [x] #4 Tests can run against an isolated test database
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add docker-compose.yml with a postgres service (healthcheck, named volume) matching DATABASE_URL in .env.example.
2. Install @nestjs/drizzle, drizzle-orm@rc, pg (+ @types/pg) and dev deps drizzle-kit@rc, @electric-sql/pglite.
3. Add src/db: schema.ts (empty for now; tables arrive with their features), a Database type, and register DrizzleModule.forRootAsync in AppModule with the node-postgres driver and DATABASE_URL from ConfigService (lazy pool, no connection at boot).
4. Add drizzle.config.ts and npm scripts db:generate / db:migrate (migrations run as a release step, not at app startup) plus db:up/db:down for compose.
5. Add a test helper that creates an isolated, in-process PostgreSQL (PGlite) per test with the migrations applied, to be swapped in with overrideProvider(getDrizzleToken()).
6. Tests: Drizzle injectable in a service via AppModule (overridden with the test DB), test DBs are isolated from each other, migrations are applied by the helper.
7. Verify against the compose Postgres: generate + migrate a scratch migration end-to-end, then revert it; document workflow in README; run build, lint, test.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation notes for review:
- Local DB: compose.yaml runs postgres:18-alpine matching DATABASE_URL in .env.example; npm run db:up / db:down. POSTGRES_PORT (compose-only, optional) remaps the host port when 5432 is taken.
- Registration: src/db/database.module.ts uses DrizzleModule.forRootAsync with the node-postgres driver and DATABASE_URL from ConfigService. The pool is lazy (no connection at boot, so the existing AppModule/e2e tests still run without a database) and is closed on shutdown. Inject with @InjectDrizzle() db: Database (src/db/database.ts). Database is typed as the driver-independent PgAsyncDatabase so services accept both node-postgres and PGlite.
- Migrations: drizzle-kit (v1 rc, as the Nest data skill recommends) via npm run db:generate -- --name=<x> and npm run db:migrate; drizzle.config.ts reads .env. Migrations are a release step, not run at app startup, to avoid races with several instances. drizzle/ holds only .gitkeep: schema.ts is intentionally empty, tables arrive with their features (users in TASK-3).
- Verified end to end: started the compose Postgres, added a scratch table, generated drizzle/<ts>_scratch/migration.sql, applied it with db:migrate (table + drizzle.__drizzle_migrations row present, re-run is a no-op), ran the tests with it, then removed the scratch table/migration and the volume.
- Decision (AC4): tests use PGlite, an in-memory real PostgreSQL in the test process, one fresh database per createTestDatabase() call with the project migrations applied (test/utils/test-database.ts). Swap it in with overrideProvider(getDrizzleToken()). This keeps npm test free of Docker and of shared state; a dockerised test database can be added later if PGlite gaps show up (e.g. extensions).
- npm audit: 0 vulnerabilities in production deps; the 7 reported are dev-only (tooling transitive deps).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T01:10:42Z

---

Picked up by backlog-orchestrator on branch `claude/task-2-set-up-postgresql-with-drizzle-and`.

---
<!-- COMMENTS:END -->
