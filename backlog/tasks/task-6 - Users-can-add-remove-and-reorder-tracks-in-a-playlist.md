---
id: TASK-6
title: Users can add, remove and reorder tracks in a playlist
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T11:51:01Z'
field_updated_at:
  status: '2026-12-31T11:42:13.662Z'
  assignee: '2026-12-31T01:17:27.915Z'
  content: '2026-12-31T11:51:01.535Z'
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
  - at: '2026-12-31T11:42:13Z'
    from: To Do
    status: In Progress
  - at: '2026-12-31T11:51:01Z'
    checked: {ac: [1, 2, 3, 4, 5]}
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
- [x] #1 POST /playlists/:id/tracks adds a track at the end or at a given position
- [x] #2 DELETE /playlists/:id/tracks/:trackId removes a track
- [x] #3 PATCH reorders a track and positions stay contiguous
- [x] #4 GET /playlists/:id includes tracks in order
- [x] #5 Concurrent reorders do not produce duplicate positions
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Schema: add a tracks table (id, playlist_id FK cascade, position int >= 0, title, artist, album?, duration_seconds > 0, external_url, created_at) with a UNIQUE (playlist_id, position) constraint made DEFERRABLE INITIALLY DEFERRED, plus relations; generate the migration with drizzle-kit and hand-add DEFERRABLE (drizzle has no builder for it).
2. TracksRepository: every write runs in one transaction that first locks the playlist row (UPDATE playlists SET updated_at = now() ... RETURNING, which also bumps updatedAt), so writes to one playlist's tracks are serialised; then shifts positions so they stay 0..n-1. Add at end / at a position (clamped to 0..n), remove (close the gap), move (clamped to 0..n-1, shift the range between old and new).
3. TracksService + TracksController under /playlists/:id/tracks: POST (201, Zod-validated body, optional position), DELETE /:trackId (204), PATCH /:trackId { position } (200, the moved track). Visibility via PlaylistPolicy view (404) and changes via update (403), reusing PlaylistsService's checks.
4. GET /playlists/:id returns the playlist with tracks ordered by position (the list endpoint stays without tracks).
5. Tests (PGlite, HTTP like playlists.controller.spec.ts): add/remove/reorder, contiguity, validation, 401/403/404, cascade on playlist delete, concurrent reorders/adds via Promise.all leave unique contiguous positions, and the DB rejects duplicate positions at commit.
6. README playlist section, notes, run build/lint/test.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation notes for review:
- Tracks live in src/playlists/ (TracksController/Service/Repository) because every track change is a playlist change: it uses PlaylistPolicy 'update' via the new PlaylistsService.findEditable() (404 if not visible, 403 if visible but not editable). PATCH /playlists/:id now also goes through findEditable.
- Fields: title, artist (1-200, trimmed), album (optional, null/empty = none), durationSeconds (integer 1-86400; the task said 'duration', I chose whole seconds), externalUrl (http/https only, <= 2048). TASK-14 may want some of these optional once links fill them in.
- position is 0-based and contiguous (0..n-1). Out-of-range positions are clamped (past the end = end/last) rather than rejected, which is more forgiving when a client's view is stale under concurrent edits; negative or non-integer positions are 400.
- PATCH /playlists/:id/tracks/:trackId only accepts { position } and returns the moved track. Editing track details is out of scope.
- GET /playlists/:id returns tracks; GET /playlists (list) does not. POST/PATCH /playlists responses don't include tracks either, so existing tests comparing GET to POST now add tracks: [].
- Concurrency: each write is one transaction that first runs UPDATE playlists SET updated_at = now() WHERE id = ... (row lock + bumps updatedAt), so writes to one playlist serialise; a concurrent playlist delete makes the write 404. Backstop: UNIQUE (playlist_id, position) DEFERRABLE INITIALLY DEFERRED plus CHECK position >= 0. Drizzle has no builder for DEFERRABLE, so I edited the generated migration by hand (drizzle-kit generate reports no drift afterwards).
- PGlite runs transactions one at a time, so the concurrency specs there only check the outcome. I also ran a throwaway check (not committed) against a real postgres:18 container: 240 concurrent moves and adds over a 20-connection pool left positions contiguous with no errors. With the lock replaced by a plain SELECT, the same check failed, so the lock is what does the work.
- Pre-existing, not touched: tsc --noEmit on the full tsconfig reports 3 'unknown' errors in src/db/database.spec.ts (specs aren't part of npm run build).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T11:42:13Z

---

Picked up by backlog-orchestrator on branch `claude/task-6-users-can-add-remove-and-reorder-tracks`.

---
<!-- COMMENTS:END -->
