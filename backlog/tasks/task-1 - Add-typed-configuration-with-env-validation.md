---
id: TASK-1
title: Add typed configuration with env validation
status: Done
assignee:
  - Claude
created_date: '2026-12-30T17:39:08Z'
updated_date: '2026-12-31T01:10:14Z'
field_updated_at:
  status: '2026-12-31T01:10:14.528Z'
  assignee: '2026-12-30T18:40:33.898Z'
  content: '2026-12-30T20:35:11.886Z'
due_date: '2026-12-31'
labels:
  - rice
  - foundation
milestone: m-0
dependencies: []
decisions:
  - decision-1
priority: high
type: chore
ordinal: 1000
workflow_history:
  - at: '2026-12-30T17:39:08Z'
    status: To Do
  - at: '2026-12-30T20:33:01Z'
    from: To Do
    status: In Progress
  - at: '2026-12-30T20:35:00Z'
    checked: {ac: [1, 2, 3, 4]}
  - at: '2026-12-30T20:35:12Z'
    from: In Progress
    status: In Review
  - at: '2026-12-31T01:10:14Z'
    from: In Review
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=100 I=0.5 C=1.0 E=0.5 → 100.0

- Reach: every request depends on correct config
- Impact: low direct user value; prevents misconfigured deploys
- Confidence: standard @nestjs/config setup
- Effort: half a week

Load settings (PORT, DATABASE_URL, session secret) through @nestjs/config and fail fast at startup when a required value is missing or malformed.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 ConfigModule is global and validates env with a schema at startup
- [x] #2 App refuses to start with a clear error when a required variable is missing
- [x] #3 .env.example documents every variable
- [x] #4 No code reads process.env directly outside config
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Install @nestjs/config and zod.
2. Add src/config/env.ts: a Zod schema for NODE_ENV, PORT (default 3000), DATABASE_URL (required, postgres URL) and SESSION_SECRET (required, min 32 chars), the inferred Env type, and a validateEnv() that throws one clear error listing every missing/malformed variable.
3. Register ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }) in AppModule (cache on).
4. main.ts reads PORT through a typed ConfigService<Env, true> instead of process.env.
5. Add .env.example documenting every variable; give tests a valid env via the Vitest configs.
6. Unit tests for validateEnv (defaults, coercion, missing and malformed values) and a test that AppModule fails to compile without required vars.
7. Run build, lint and tests; check acceptance criteria.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- Added @nestjs/config 12.1.2 and zod 4.6.7. The schema is in src/config/env.schema.ts (exports envSchema and the Env type). Inject config as ConfigService<Env, true> and read it with get('X', { infer: true }).
- ConfigModule.forRoot({ isGlobal: true, cache: true, validationSchema: envSchema }) sits directly in AppModule. I used Zod through the built-in Standard Schema support, not a custom validate(), because @nestjs/config already formats issues as 'Config validation error: VAR: message' and leaves rejected values out of the message.
- Variables: NODE_ENV (development|production|test, default development), PORT (1-65535, default 3000), DATABASE_URL (required, postgres:// or postgresql:// URL), SESSION_SECRET (required, at least 32 chars). A missing variable reports 'is required'. Checked by hand: dist/main.js without the required variables exits with code 1 and prints 'DATABASE_URL: is required / SESSION_SECRET: is required'.
- Effect on later tasks: DATABASE_URL and SESSION_SECRET are required now, so every environment (CI too) must set them before TASK-2/TASK-3 use them. The Vitest configs (unit and e2e) supply valid test values through test.env.
- Validation runs when app.module.ts is imported (the forRoot() call), not when it is compiled. That is why src/app.module.spec.ts runs vi.resetModules() and re-imports AppModule after vi.stubEnv(). Modules that later need config in their own options (Drizzle, throttler) should use forRootAsync with ConfigService.
- The SESSION_SECRET placeholder in .env.example is long enough to pass validation, so local setup works without changes. Production must set a real secret.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-30T20:33:02Z

---

Picked up by backlog-orchestrator on branch `claude/task-1-add-typed-configuration-with-env`.

---

author: @claude
created: 2026-12-30T20:35:11Z

---

TASK-1 is finished and committed in four commits on `claude/task-1-add-typed-configuration-with-env`. The app now checks its environment variables at startup and refuses to start if a required one is missing or malformed. Build, lint, unit tests (16) and the e2e test all pass. I also ran the built app by hand: without the required variables it exits with code 1 and prints `Config validation error: DATABASE_URL: is required` and `SESSION_SECRET: is required`. With them set, it starts and serves `/`.

**What changed**
- **Packages:** added `@nestjs/config` and `zod`.
- **Schema:** `src/config/env.schema.ts` lists every variable and exports an `Env` type, so other code can read config with types through `ConfigService<Env, true>`.
  - `NODE_ENV`: development, production or test (default development).
  - `PORT`: 1–65535 (default 3000).
  - `DATABASE_URL`: required, must start with `postgres://` or `postgresql://`.
  - `SESSION_SECRET`: required, at least 32 characters. Error messages never include the rejected value.
- **Startup:** `ConfigModule` is global and set up directly in `src/app.module.ts`. `src/main.ts` now reads `PORT` through `ConfigService`; no code in `src/` reads `process.env` directly.
- **`.env.example`:** documents every variable, including how to generate a session secret.
- **Tests:** specs for the schema and for startup (typed values come through, missing or bad values stop the app). Both Vitest configs now supply valid test values.

**Worth a look in review**
- **Both variables are required everywhere now.** CI and every deploy environment need `DATABASE_URL` and `SESSION_SECRET` set, even though nothing uses them until TASK-2 and TASK-3.
- **The check runs when `app.module.ts` is imported, not when the app is built from it.** That's why `src/app.module.spec.ts` re-imports `AppModule` after changing the env. Later modules that need config values in their setup (Drizzle, rate limiting) should use `forRootAsync` with `ConfigService`.
- **The `SESSION_SECRET` placeholder in `.env.example` passes validation,** so local setup works without edits. Production must set a real secret.

Verified with `npm run build`, `npm run lint`, `npm test`. Estimated agent cost: $0.90.

---
<!-- COMMENTS:END -->
