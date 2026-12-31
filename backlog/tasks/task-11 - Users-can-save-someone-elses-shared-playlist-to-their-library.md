---
id: TASK-11
title: Users can save someone else's shared playlist to their library
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T13:50:19Z'
field_updated_at:
  status: '2026-12-31T13:50:19.768Z'
  assignee: '2026-12-31T13:39:00.897Z'
  content: '2026-12-31T13:50:19.986Z'
labels:
  - rice
  - sharing
milestone: m-1
dependencies:
  - TASK-8
decisions:
  - decision-1
priority: medium
type: feature
ordinal: 11000
workflow_history:
  - at: '2026-12-30T17:39:10Z'
    status: To Do
  - at: '2026-12-31T13:50:19Z'
    from: To Do
    status: In Progress
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=40 I=1 C=0.5 E=1 → 20.0

- Reach: recipients who have or create an account
- Impact: medium: keeps users coming back
- Confidence: low: a guess until sharing usage is seen
- Effort: about a week

Let a signed-in user keep a shared playlist in their library, following the original rather than copying it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A signed-in user can save a playlist from its share link
- [ ] #2 Saved playlists appear in the user's library, marked as not owned
- [ ] #3 Revoking the link removes access from saved copies too
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T13:50:19Z

---

Picked up by backlog-orchestrator on branch `claude/task-11-users-can-save-someone-else-s-shared`.

---
<!-- COMMENTS:END -->
