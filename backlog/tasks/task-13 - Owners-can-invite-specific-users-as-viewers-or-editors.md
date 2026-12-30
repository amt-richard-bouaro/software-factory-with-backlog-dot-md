---
id: TASK-13
title: Owners can invite specific users as viewers or editors
status: To Do
assignee: []
created_date: '2026-12-30T17:39:11Z'
labels:
  - rice
  - sharing
  - auth
milestone: m-1
dependencies:
  - TASK-4
  - TASK-6
decisions:
  - decision-1
priority: medium
type: feature
ordinal: 13000
workflow_history:
  - at: '2026-12-30T17:39:11Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=30 I=2 C=0.5 E=2 → 15.0

- Reach: owners who collaborate on playlists
- Impact: high for collaborative playlists
- Confidence: low: unclear demand beyond public links
- Effort: two weeks incl. role policies

Per-user access to a playlist with viewer and editor roles, on top of the owner policy.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Owner can grant viewer or editor access to an existing user
- [ ] #2 Editors can change tracks but not delete the playlist or manage access
- [ ] #3 Owner can change or remove a user's access
- [ ] #4 Policies are covered by tests for each role
<!-- AC:END -->
