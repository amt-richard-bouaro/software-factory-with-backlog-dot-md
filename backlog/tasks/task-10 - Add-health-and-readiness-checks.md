---
id: TASK-10
title: Add health and readiness checks
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T13:39:06Z'
field_updated_at:
  status: '2026-12-31T13:39:06.325Z'
  assignee: '2026-12-31T13:38:52.286Z'
  content: '2026-12-31T13:39:06.545Z'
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

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T13:39:06Z

---

Picked up by backlog-orchestrator on branch `claude/task-10-add-health-and-readiness-checks`.

---
<!-- COMMENTS:END -->
