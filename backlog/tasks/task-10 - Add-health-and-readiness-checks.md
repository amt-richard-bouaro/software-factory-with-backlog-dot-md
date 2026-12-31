---
id: TASK-10
title: Add health and readiness checks
status: In Review
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T13:50:02Z'
field_updated_at:
  status: '2026-12-31T13:50:02.531Z'
  assignee: '2026-12-31T13:38:52.286Z'
  content: '2026-12-31T13:50:02.300Z'
labels:
  - rice
  - ops
milestone: m-1
dependencies:
  - TASK-2
decisions:
  - decision-1
priority: medium
type: chore
ordinal: 10000
workflow_history:
  - at: '2026-12-30T17:39:10Z'
    status: To Do
  - at: '2026-12-31T13:39:06Z'
    from: To Do
    status: In Progress
  - at: '2026-12-31T13:48:09Z'
    checked: {ac: [1, 2]}
  - at: '2026-12-31T13:50:02Z'
    from: In Progress
    status: In Review
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=50 I=0.25 C=0.8 E=0.5 → 20.0

- Reach: indirect: faster recovery from outages for anyone using the app at that time
- Impact: minimal
- Confidence: medium
- Effort: half a week with @nestjs/terminus

Liveness and readiness endpoints for deployment, checking the database.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 GET /health/live returns 200 when the process is up
- [x] #2 GET /health/ready checks the database and returns 503 when it is down
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Install @nestjs/terminus (first-party health checks).
2. Add src/health/: DatabaseHealthIndicator (select 1 via the injected Drizzle db, 1s timeout), HealthController (@Public, GET /health/live with no dependencies, GET /health/ready via HealthCheckService -> 503 when the db check fails), HealthModule with TerminusModule.forRoot({ gracefulShutdownTimeoutMs }).
3. Import HealthModule in AppModule; enable shutdown hooks in main.ts so the readiness probe reports shutting_down on SIGTERM.
4. Tests (health.controller.spec.ts): live 200 without touching db; ready 200 with a PGlite db; ready 503 when the db query fails.
5. Document endpoints in README; run build, lint, test.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- Paths follow the task (/health/live, /health/ready) rather than the Nest skill's /health and /ready.
- Readiness check: select 1 through the injected Drizzle db, 1 s timeout (a hanging db is unready too).
- The probes are public, so a failed check answers message 'Database unavailable' instead of the driver error (which can name hosts/users); DatabaseHealthIndicator logs the real error with its cause chain.
- TerminusModule gracefulShutdownTimeoutMs=2000 and app.enableShutdownHooks() in main.ts: on SIGTERM readiness answers 503 status shutting_down for 2 s, then Nest closes (and the pg pool with it). Liveness stays 200 during the drain.
- Tests: src/health/health.controller.spec.ts (PGlite; db failure, hang and liveness-isolation via spies). Also checked the built app with NODE_ENV=production and an unreachable DATABASE_URL: live 200, ready 503, shutting_down after SIGTERM, error logged with ECONNREFUSED cause.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T13:39:06Z

---

Picked up by backlog-orchestrator on branch `claude/task-10-add-health-and-readiness-checks`.

---

author: @claude
created: 2026-12-31T13:50:02Z

---

I added two health endpoints using `@nestjs/terminus`, the NestJS health-check package. Build, lint and all 192 tests pass, and both acceptance criteria are checked off on the task.

- **`GET /health/live`** (criterion 1): returns `200 {"status":"ok"}` without querying the database, since restarting the app wouldn't fix a database that's down. Both endpoints are public (no sign-in needed).
- **`GET /health/ready`** (criterion 2): runs `select 1` on the database with a 1-second timeout. It returns 200 when the database answers and 503 when the query fails or hangs.

**Things to review:**
- **Paths:** I used `/health/live` and `/health/ready` as the task says. The installed NestJS skill suggests `/health` and `/ready` instead.
- **Failure message:** because the endpoint is public, a failed check returns `"message": "Database unavailable"` rather than the database driver's error, which can name hosts and users. The real error, including the underlying cause such as `ECONNREFUSED`, goes to the log from `DatabaseHealthIndicator`.
- **Shutdown behaviour (new):** `main.ts` now calls `app.enableShutdownHooks()`, and the health module has a 2-second grace period. When the app gets SIGTERM, readiness returns 503 (`"status":"shutting_down"`) for 2 seconds before the app closes, so the load balancer stops sending traffic first. Liveness stays 200 during that time. A side effect is that shutdown now also closes the database connection pool.

**Testing:** `src/health/health.controller.spec.ts` has 5 tests using the in-memory test database. They cover: live returns 200 and never queries the database, ready returns 200 when the database is up, 503 with the generic message (the driver error is logged, not returned), and 503 when the database hangs.

I also ran the built app with `NODE_ENV=production` and an unreachable database. Live returned 200, ready returned 503 and logged the `ECONNREFUSED` cause, and after SIGTERM ready reported `shutting_down` before the process exited. I didn't run it against a reachable PostgreSQL; the 200 case is covered only by the test database.

The README has a new "Health checks" section. The work is in four commits on the branch: dependency, feature, docs and the task update.

Verified with `npm run build`, `npm run lint`, `npm test`. Estimated agent cost: $1.23.

---
<!-- COMMENTS:END -->
