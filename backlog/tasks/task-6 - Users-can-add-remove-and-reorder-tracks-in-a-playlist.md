---
id: TASK-6
title: Users can add, remove and reorder tracks in a playlist
status: Done
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T12:34:14Z'
field_updated_at:
  status: '2026-12-31T12:34:14.260Z'
  assignee: '2026-12-31T01:17:27.915Z'
  content: '2026-12-31T11:52:44.623Z'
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
  - at: '2026-12-31T11:52:44Z'
    from: In Progress
    status: In Review
  - at: '2026-12-31T12:34:14Z'
    from: In Review
    status: Done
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

author: @claude
created: 2026-12-31T11:52:44Z

---

Users can now add, remove and reorder tracks in a playlist, and `GET /playlists/:id` returns them in order. All five acceptance criteria are checked. `npm run build`, `npm run lint` and `npm test` pass (154 tests).

**What changed**
- **New table:** `tracks` stores title, artist, an optional album, `durationSeconds`, `externalUrl` and a 0-based `position`. Deleting a playlist deletes its tracks.
- **Endpoints:**
  - `POST /playlists/:id/tracks` adds a track at the end, or at `position` if one is given, and moves the later tracks down.
  - `PATCH /playlists/:id/tracks/:trackId` takes `{ position }` and returns the moved track.
  - `DELETE /playlists/:id/tracks/:trackId` removes the track and closes the gap.
- **Access:** changing tracks needs the same right as renaming the playlist. A caller who can't see the playlist gets 404; one who can see it but not change it gets 403.
- **Concurrent edits:** each change runs in one transaction that first locks the playlist's row, so changes to the same playlist happen one at a time. This also updates the playlist's `updatedAt`. As a final check, the database refuses to store two tracks at the same position in a playlist.
- **Testing the locking:** the test database used by the specs runs transactions one at a time, so those tests only check the end result. I also ran a throwaway script, not committed, against a real PostgreSQL container: 240 changes at once over 20 connections left positions in order with no gaps and no errors. With the lock removed, the same script failed.

**Choices worth checking**
- **Hand-edited migration:** Drizzle can't declare a constraint that is checked at commit, so I added that to the generated SQL myself. Running `drizzle-kit generate` again reports no changes.
- **Out-of-range positions:** a position past the end is treated as the end rather than rejected, which is kinder to clients working from a stale view. Negative or fractional positions get a 400.
- **Duration:** the task just said "duration"; I chose whole seconds, from 1 to 86400 (24 hours).
- **Required fields:** title, artist, duration and link are all required. TASK-14 (filling details in from a link) may want some of them optional.
- **`PATCH` scope:** the track `PATCH` only changes the position. Editing a track's details isn't included.
- **Where tracks appear:** only the single-playlist `GET` includes `tracks`; the list endpoint and the create and rename responses don't. Existing tests that compare `GET` to `POST` now expect an extra `tracks: []`.
- **Rename path:** `PATCH /playlists/:id` now goes through the same new permission check as tracks (`findEditable`). Its behaviour is unchanged.

Running the type checker over the specs reports 3 errors in `src/db/database.spec.ts`. I didn't touch that file, and `npm run build` doesn't compile specs. The README has the new endpoints, and the task notes cover all of the above.

Verified with `npm run build`, `npm run lint`, `npm test`. Estimated agent cost: $1.71.

---
<!-- COMMENTS:END -->
