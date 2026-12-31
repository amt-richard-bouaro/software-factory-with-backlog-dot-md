---
id: TASK-8
title: Anyone with a share link can view the playlist without an account
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T12:57:29Z'
field_updated_at:
  status: '2026-12-31T12:49:02.072Z'
  assignee: '2026-12-31T01:17:51.873Z'
  content: '2026-12-31T12:57:29.389Z'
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
  - at: '2026-12-31T12:57:29Z'
    checked: {ac: [1, 2, 3, 4]}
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
- [x] #1 GET /shared/:token is public and returns the playlist name, owner display name and tracks
- [x] #2 Revoked or unknown tokens return 404
- [x] #3 The response never exposes owner email or private fields
- [x] #4 Endpoint is covered by an e2e test
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Fix the broken merge left on main by TASK-6/TASK-7 (build fails): PlaylistsModule has duplicate controllers/providers/exports keys; relations.ts hangs tracks off shareLinks instead of playlists; README puts the Tracks section under Share links.
2. Owner display name: users have none yet. Add a nullable users.display_name column (migration), an optional displayName (trimmed, 1-50, blank = none) on POST /auth/sign-up, and expose it on the User returned by the auth routes.
3. ShareLinksRepository.findSharedPlaylist(token): one relational query share_links -> playlist -> owner + tracks (ordered by position), selecting an explicit whitelist of columns only (no ids, owner id or email, timestamps).
4. ShareLinksService.findSharedPlaylist(token): 404 for unknown/revoked/replaced tokens.
5. SharedPlaylistsController: GET /shared/:token, @Public(), Cache-Control: no-store. Response { name, description, owner: { displayName }, tracks: [{ position, title, artist, album, durationSeconds, externalUrl }] }.
6. e2e test in test/ (Supertest against AppModule on PGlite): anonymous view, track order, 404 for unknown/revoked/replaced/deleted tokens, no email or private fields in the body. Update auth specs for displayName.
7. Document in README; run build, lint, test, test:e2e.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- Fixed main first (own commit): the TASK-6/TASK-7 merge (d0bc179) left PlaylistsModule with duplicate controllers/providers/exports keys, so npm run build failed; it also hung the tracks relation off shareLinks instead of playlists, and put the README Tracks section under Share links.
- Product decision for review: users had no display name, so AC1 couldn't be met as written. Added a nullable users.display_name (migration 20261231125210_add_users_display_name) and an optional displayName on POST /auth/sign-up (trimmed, max 50, blank = none). It is also returned on the User from the auth routes. Existing users have none: the shared view then returns owner.displayName = null and never falls back to the email (or part of it). There is no endpoint to change it after sign-up yet; that would be a follow-up task if wanted.
- Response shape: { name, description, owner: { displayName }, tracks: [{ position, title, artist, album, durationSeconds, externalUrl }] }. I included description (owner-written, meant for viewers) even though the AC only names name/owner/tracks. Left out: all ids (playlist, owner, track), timestamps and email. It is built from one relational query that selects explicit columns only (ShareLinksRepository.findSharedPlaylist), so new columns are opt-in.
- Cache-Control: no-store so a revoked link isn't served from a cache. Unknown, malformed and revoked tokens get the same 404 body.
- AC4: test/shared-playlists.e2e-spec.ts runs under npm run test:e2e (not npm test, whose config only picks *.spec.ts). I checked that the tests catch regressions: removing @Public() or selecting an extra id column makes them fail.
- tsc --noEmit over specs reports 3 old errors in src/db/database.spec.ts (result is unknown); the build excludes specs. Not touched.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T12:49:02Z

---

Picked up by backlog-orchestrator on branch `claude/task-8-anyone-with-a-share-link-can-view-the`.

---
<!-- COMMENTS:END -->
