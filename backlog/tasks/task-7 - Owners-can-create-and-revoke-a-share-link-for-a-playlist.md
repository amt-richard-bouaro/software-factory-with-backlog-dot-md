---
id: TASK-7
title: Owners can create and revoke a share link for a playlist
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T11:42:13Z'
field_updated_at:
  status: '2026-12-31T11:42:13.594Z'
  assignee: '2026-12-31T01:17:36.990Z'
  content: '2026-12-31T11:42:13.780Z'
labels:
  - rice
  - sharing
milestone: m-0
dependencies:
  - TASK-5
decisions:
  - decision-1
priority: high
type: feature
ordinal: 7000
workflow_history:
  - at: '2026-12-30T17:39:09Z'
    status: To Do
  - at: '2026-12-31T11:42:13Z'
    from: To Do
    status: In Progress
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=80 I=3 C=0.8 E=1 → 192.0

- Reach: most owners are expected to share at least one playlist
- Impact: massive: sharing is the product's differentiator
- Confidence: medium: link format and expiry not yet decided
- Effort: about a week

Generate an unguessable token per playlist that grants read-only access; the owner can revoke it and generate a new one.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 POST /playlists/:id/share-link returns a URL with a random, unguessable token
- [ ] #2 DELETE /playlists/:id/share-link revokes it and old links stop working
- [ ] #3 Only the owner can create or revoke the link
- [ ] #4 Tokens are not derivable from playlist IDs
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T11:42:13Z

---

Picked up by backlog-orchestrator on branch `claude/task-7-owners-can-create-and-revoke-a-share`.

---
<!-- COMMENTS:END -->
