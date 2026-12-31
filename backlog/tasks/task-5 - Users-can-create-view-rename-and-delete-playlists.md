---
id: TASK-5
title: Users can create, view, rename and delete playlists
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T11:39:24Z'
field_updated_at:
  status: '2026-12-31T11:34:59.472Z'
  assignee: '2026-12-31T01:17:17.405Z'
  content: '2026-12-31T11:39:24.364Z'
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
  - at: '2026-12-31T11:39:24Z'
    checked: {ac: [1, 2, 3, 4, 5]}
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
- [x] #1 POST /playlists creates a private playlist owned by the caller
- [x] #2 GET /playlists lists the caller's playlists
- [x] #3 GET /playlists/:id returns a playlist the caller may see, otherwise 404
- [x] #4 PATCH and DELETE /playlists/:id work for the owner only
- [x] #5 Input is validated (name required, length limits)
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Schema: add a playlists table to src/db/schema.ts (uuid id, owner_id FK -> users ON DELETE CASCADE, name, nullable description, created_at, updated_at, index on owner_id) and its relations; generate the migration with drizzle-kit.
2. Policy: add a 'view' record ability to PlaylistPolicy (owner only for now; share links and invites widen it later).
3. Validation: src/playlists/playlists.schemas.ts with Zod: name trimmed 1-100 chars required on create; description optional, up to 1000 chars, null clears it; PATCH accepts either field but needs at least one.
4. PlaylistsRepository (Drizzle queries, maps rows to a Playlist response type), PlaylistsService (reads the caller from AuthenticationContext; GET/PATCH/DELETE load the playlist, 404 when missing or not viewable, then authorize update/delete -> 403), PlaylistsController (@Can.Anyone() on every route; POST 201, GET list, GET :id, PATCH 200, DELETE 204). Non-UUID ids answer 404.
5. Tests: policy unit tests for view; HTTP tests on the real endpoints against PGlite (create/list/get/patch/delete, other user 404, anonymous 401, validation 400). Replace the TASK-4 probe controller tests for update/delete with these; keep the protected-by-default checks.
6. README: document the playlist endpoints. Run build, lint, test.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- Non-owners get 404, not 403, on PATCH/DELETE: a private playlist the caller may not view is reported as missing (AC #3), so its existence isn't revealed. PlaylistPolicy gained a 'view' ability; the service answers 404 when view is refused, then authorize('update'|'delete') answers 403. The 403 path is reachable once share links/invites (TASK-7/13) let non-owners view; a test spies view=true to cover it now. This changes TASK-4's README example, which showed 403 for another user.
- 'Private by default' has no column: privacy is the policy (owner only). TASK-7/13 widen the view ability rather than flip a flag.
- Limits: name trimmed 1-100 chars; description up to 1000 chars, null or empty clears it; PATCH needs at least one field. Unknown body keys (e.g. ownerId) are stripped. Non-UUID ids answer 404 (checked before querying, since PostgreSQL would reject the cast with a 500).
- GET /playlists is not paginated; add cursor paging when lists grow.
- updated_at is set by Drizzle's $onUpdate, not a DB trigger.
- TASK-4's probe tests for update/delete were replaced by tests on the real endpoints (src/playlists/playlists.controller.spec.ts); the protected-by-default probe tests moved to src/authorization.spec.ts.
- Migration: drizzle/20261231113548_create_playlists (playlists table, FK to users ON DELETE CASCADE, index on (owner_id, created_at)).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T11:34:59Z

---

Picked up by backlog-orchestrator on branch `claude/task-5-users-can-create-view-rename-and-delete`.

---
<!-- COMMENTS:END -->
