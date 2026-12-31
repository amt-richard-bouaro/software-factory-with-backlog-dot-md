---
id: TASK-5
title: Users can create, view, rename and delete playlists
status: Done
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T11:42:06Z'
field_updated_at:
  status: '2026-12-31T11:42:06.309Z'
  assignee: '2026-12-31T01:17:17.405Z'
  content: '2026-12-31T11:40:33.477Z'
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
  - at: '2026-12-31T11:40:33Z'
    from: In Progress
    status: In Review
  - at: '2026-12-31T11:42:06Z'
    from: In Review
    status: Done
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

author: @claude
created: 2026-12-31T11:40:33Z

---

TASK-5 is finished: signed-in users can now create, list, view, rename and delete their own playlists. All five acceptance criteria are checked on the task. `npm run build`, `npm run lint`, `npm test` (96 tests) and `npm run test:e2e` all pass.

**What changed**
- **Table:** a new `playlists` table with id, owner, name, optional description and timestamps. Deleting a user deletes their playlists. The migration is `drizzle/20261231113548_create_playlists`.
- **Endpoints** (in `src/playlists/`), all requiring sign-in:
  - `POST /playlists` creates a playlist owned by the caller (201).
  - `GET /playlists` lists the caller's own playlists, newest first.
  - `GET /playlists/:id` returns a playlist the caller can see; otherwise 404.
  - `PATCH /playlists/:id` renames it or changes the description (owner only).
  - `DELETE /playlists/:id` deletes it (204, owner only).
- **Validation:** the name is trimmed and must be 1–100 characters. The description can be up to 1000 characters, and `null` or an empty string clears it. A PATCH must change at least one of the two. An `ownerId` sent in the body is ignored.
- **Tests:** HTTP tests run the whole app on PGlite (in-memory Postgres) against the real endpoints. They replace TASK-4's stand-in tests for update and delete. TASK-4's "protected by default" checks moved to `src/authorization.spec.ts`.
- **README:** a new Playlists section, and an updated Authorization example.

**Decisions to review**
- **Other users get 404, not 403, on PATCH and DELETE.** A private playlist is reported as missing, so its existence isn't revealed (as AC #3 asks for GET). This changes what TASK-4's README example showed. To support it, `PlaylistPolicy` has a new `view` ability. Someone who can view a playlist but not change it gets 403. That can't happen until share links or invites exist (TASK-7/13), so one test fakes it.
- **"Private by default" has no database column.** Privacy comes from the policy: only the owner can view. Later tasks would extend who can view rather than switch a flag.
- **An id that isn't a valid UUID returns 404.** Without that check, Postgres would reject the query and the app would return a 500.
- **`GET /playlists` is not paginated.** Cursor paging can be added when lists get long.

Verified with `npm run build`, `npm run lint`, `npm test`. Estimated agent cost: $1.28.

---
<!-- COMMENTS:END -->
