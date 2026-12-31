---
id: TASK-4
title: Protect every route by default with owner-based authorization
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T08:20:34Z'
field_updated_at:
  status: '2026-12-31T08:20:34.575Z'
  assignee: '2026-12-31T01:17:07.440Z'
  content: '2026-12-31T08:20:34.758Z'
labels:
  - rice
  - auth
  - security
milestone: m-0
dependencies:
  - TASK-3
decisions:
  - decision-1
priority: high
type: feature
ordinal: 4000
workflow_history:
  - at: '2026-12-30T17:39:09Z'
    status: To Do
  - at: '2026-12-31T08:20:34Z'
    from: To Do
    status: In Progress
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=100 I=2 C=0.8 E=1 → 160.0

- Reach: applies to every request
- Impact: high: prevents users reading or editing others' private playlists
- Confidence: medium: policy shape will evolve with sharing roles
- Effort: about a week

Global auth guard with an explicit @Public() opt-out, and @nestjs/authorization policies so only a playlist's owner can change it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Routes require a signed-in user unless marked @Public()
- [ ] #2 A policy allows only the owner to update or delete a playlist
- [ ] #3 Unauthorized access returns 403 and unauthenticated returns 401
- [ ] #4 Tests cover owner, other user and anonymous access
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T08:20:34Z

---

Picked up by backlog-orchestrator on branch `claude/task-4-protect-every-route-by-default-with`.

---
<!-- COMMENTS:END -->
