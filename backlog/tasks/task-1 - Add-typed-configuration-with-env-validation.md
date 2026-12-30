---
id: TASK-1
title: Add typed configuration with env validation
status: To Do
assignee: []
created_date: '2026-12-30T17:39:08Z'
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
