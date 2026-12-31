---
id: TASK-2
title: Set up PostgreSQL with Drizzle and migrations
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T01:10:42Z'
field_updated_at:
  status: '2026-12-31T01:10:42.812Z'
  assignee: '2026-12-30T18:40:58.653Z'
  content: '2026-12-31T01:10:42.880Z'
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
- [ ] #1 docker compose starts a local Postgres
- [ ] #2 Drizzle is registered and injectable in services
- [ ] #3 npm scripts generate and run migrations
- [ ] #4 Tests can run against an isolated test database
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T01:10:42Z

---

Picked up by backlog-orchestrator on branch `claude/task-2-set-up-postgresql-with-drizzle-and`.

---
<!-- COMMENTS:END -->
