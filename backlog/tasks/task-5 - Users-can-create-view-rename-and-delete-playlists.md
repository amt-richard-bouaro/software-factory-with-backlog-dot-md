---
id: TASK-5
title: Users can create, view, rename and delete playlists
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T11:34:59Z'
field_updated_at:
  status: '2026-12-31T11:34:59.472Z'
  assignee: '2026-12-31T01:17:17.405Z'
  content: '2026-12-31T11:34:59.654Z'
labels:
  - rice
  - playlists
milestone: m-0
dependencies:
  - TASK-4
decisions:
  - decision-1
priority: high
type: feature
ordinal: 5000
workflow_history:
  - at: '2026-12-30T17:39:09Z'
    status: To Do
  - at: '2026-12-31T11:34:59Z'
    from: To Do
    status: In Progress
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=100 I=3 C=1.0 E=1.5 → 200.0

- Reach: the core action of the product
- Impact: massive: the reason the app exists
- Confidence: high: plain CRUD
- Effort: a week and a half incl. validation and tests

Playlists table and endpoints. A playlist has a name, optional description, owner and is private by default.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 POST /playlists creates a private playlist owned by the caller
- [ ] #2 GET /playlists lists the caller's playlists
- [ ] #3 GET /playlists/:id returns a playlist the caller may see, otherwise 404
- [ ] #4 PATCH and DELETE /playlists/:id work for the owner only
- [ ] #5 Input is validated (name required, length limits)
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T11:34:59Z

---

Picked up by backlog-orchestrator on branch `claude/task-5-users-can-create-view-rename-and-delete`.

---
<!-- COMMENTS:END -->
