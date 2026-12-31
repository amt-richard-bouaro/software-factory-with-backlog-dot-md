---
id: TASK-10
title: Add health and readiness checks
status: To Do
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T13:38:52Z'
field_updated_at:
  assignee: '2026-12-31T13:38:52.286Z'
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
- [ ] #1 GET /health/live returns 200 when the process is up
- [ ] #2 GET /health/ready checks the database and returns 503 when it is down
<!-- AC:END -->
