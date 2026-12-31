---
id: TASK-8
title: Anyone with a share link can view the playlist without an account
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T12:49:02Z'
field_updated_at:
  status: '2026-12-31T12:49:02.072Z'
  assignee: '2026-12-31T01:17:51.873Z'
  content: '2026-12-31T12:49:02.239Z'
labels:
  - rice
  - sharing
milestone: m-0
dependencies:
  - TASK-7
decisions:
  - decision-1
priority: high
type: feature
ordinal: 8000
workflow_history:
  - at: '2026-12-30T17:39:10Z'
    status: To Do
  - at: '2026-12-31T12:49:02Z'
    from: To Do
    status: In Progress
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=60 I=2 C=0.8 E=1 → 96.0

- Reach: recipients of shared links, many without accounts
- Impact: high: the receiving side of sharing
- Confidence: medium: unsure how many recipients will lack accounts
- Effort: about a week

A public endpoint that resolves a share token to a read-only view of the playlist and its tracks.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 GET /shared/:token is public and returns the playlist name, owner display name and tracks
- [ ] #2 Revoked or unknown tokens return 404
- [ ] #3 The response never exposes owner email or private fields
- [ ] #4 Endpoint is covered by an e2e test
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T12:49:02Z

---

Picked up by backlog-orchestrator on branch `claude/task-8-anyone-with-a-share-link-can-view-the`.

---
<!-- COMMENTS:END -->
