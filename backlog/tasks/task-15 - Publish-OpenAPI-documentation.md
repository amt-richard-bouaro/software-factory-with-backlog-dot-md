---
id: TASK-15
title: Publish OpenAPI documentation
status: To Do
assignee: []
created_date: '2026-12-30T17:39:11Z'
labels:
  - rice
  - docs
milestone: m-1
dependencies: []
decisions:
  - decision-1
priority: low
type: docs
ordinal: 15000
workflow_history:
  - at: '2026-12-30T17:39:11Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=10 I=0.5 C=1.0 E=0.5 → 10.0

- Reach: developers and integrators, not end users
- Impact: low
- Confidence: high: @nestjs/swagger
- Effort: half a week

Serve generated API docs from the controllers and schemas.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 OpenAPI spec is generated from the code
- [ ] #2 Docs are served at /docs outside production or behind auth
<!-- AC:END -->
