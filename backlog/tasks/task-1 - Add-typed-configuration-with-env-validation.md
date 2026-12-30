---
id: TASK-1
title: Add typed configuration with env validation
status: In Progress
assignee:
  - Claude
created_date: '2026-12-30T17:39:08Z'
updated_date: '2026-12-30T20:33:02Z'
field_updated_at:
  status: '2026-12-30T20:33:01.848Z'
  assignee: '2026-12-30T18:40:33.898Z'
  content: '2026-12-30T20:33:02.037Z'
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
- [ ] #1 ConfigModule is global and validates env with a schema at startup
- [ ] #2 App refuses to start with a clear error when a required variable is missing
- [ ] #3 .env.example documents every variable
- [ ] #4 No code reads process.env directly outside config
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-30T20:33:02Z

---

Picked up by backlog-orchestrator on branch `claude/task-1-add-typed-configuration-with-env`.

---
<!-- COMMENTS:END -->
