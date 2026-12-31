---
id: TASK-9
title: Rate-limit sign-in, sign-up and share-link endpoints
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T13:39:06Z'
field_updated_at:
  status: '2026-12-31T13:39:06.324Z'
  assignee: '2026-12-31T13:38:42.125Z'
  content: '2026-12-31T13:39:06.547Z'
labels:
  - rice
  - security
milestone: m-0
dependencies:
  - TASK-3
decisions:
  - decision-1
priority: medium
type: feature
ordinal: 9000
workflow_history:
  - at: '2026-12-30T17:39:10Z'
    status: To Do
  - at: '2026-12-31T13:39:06Z'
    from: To Do
    status: In Progress
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=100 I=0.25 C=0.8 E=0.5 → 40.0

- Reach: protects every account
- Impact: minimal visible effect; reduces brute force and token guessing
- Confidence: medium
- Effort: half a week with @nestjs/throttler

Add @nestjs/throttler with tighter limits on auth and public share endpoints.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Auth endpoints are limited per IP and per email
- [ ] #2 GET /shared/:token is limited per IP
- [ ] #3 Exceeding a limit returns 429 with Retry-After
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T13:39:06Z

---

Picked up by backlog-orchestrator on branch `claude/task-9-rate-limit-sign-in-sign-up-and-share`.

---
<!-- COMMENTS:END -->
