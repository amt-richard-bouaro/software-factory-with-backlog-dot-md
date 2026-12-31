---
id: TASK-10
title: Add health and readiness checks
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T13:48:09Z'
field_updated_at:
  status: '2026-12-31T13:39:06.325Z'
  assignee: '2026-12-31T13:38:52.286Z'
  content: '2026-12-31T13:48:09.916Z'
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
<!-- COMMENTS:END -->
