---
id: TASK-6
title: Users can add, remove and reorder tracks in a playlist
status: To Do
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T01:17:27Z'
field_updated_at:
  assignee: '2026-12-31T01:17:27.915Z'
labels:
  - rice
  - playlists
milestone: m-0
dependencies:
  - TASK-5
decisions:
  - decision-1
priority: high
type: feature
ordinal: 6000
workflow_history:
  - at: '2026-12-30T17:39:09Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=100 I=3 C=1.0 E=1.5 → 200.0

- Reach: every playlist holds tracks
- Impact: massive: an empty playlist has no value
- Confidence: high: well-understood model
- Effort: a week and a half; ordering needs care under concurrent edits

Tracks stored per playlist with title, artist, optional album, duration and an external link. Position is explicit and stable.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 POST /playlists/:id/tracks adds a track at the end or at a given position
- [ ] #2 DELETE /playlists/:id/tracks/:trackId removes a track
- [ ] #3 PATCH reorders a track and positions stay contiguous
- [ ] #4 GET /playlists/:id includes tracks in order
- [ ] #5 Concurrent reorders do not produce duplicate positions
<!-- AC:END -->
