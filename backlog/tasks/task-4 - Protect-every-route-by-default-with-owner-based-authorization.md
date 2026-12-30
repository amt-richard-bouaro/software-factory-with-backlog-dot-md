---
id: TASK-4
title: Protect every route by default with owner-based authorization
status: To Do
assignee: []
created_date: '2026-12-30T17:39:09Z'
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
