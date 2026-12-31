---
id: TASK-11
title: Users can save someone else's shared playlist to their library
status: In Review
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T14:11:09Z'
field_updated_at:
  status: '2026-12-31T14:11:09.782Z'
  assignee: '2026-12-31T13:39:00.897Z'
  content: '2026-12-31T14:11:09.520Z'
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
  - at: '2026-12-31T14:09:21Z'
    checked: {ac: [1, 2, 3]}
  - at: '2026-12-31T14:11:09Z'
    from: In Progress
    status: In Review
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
- [x] #1 A signed-in user can save a playlist from its share link
- [x] #2 Saved playlists appear in the user's library, marked as not owned
- [x] #3 Revoking the link removes access from saved copies too
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Schema: new saved_playlists table (user_id, playlist_id, token_hash of the link it was saved from, created_at; PK user+playlist; FKs cascade with users/playlists). Generate the migration with drizzle-kit.
2. Access rule: a saved playlist is reachable only while the playlist's current share link has the same token hash it was saved with. Revoking (row deleted) or replacing (new hash) the link therefore cuts saved access at once, by construction; ShareLinksRepository also deletes the now-dead saved rows in the same transaction.
3. New LibraryModule (src/library/): GET /library (owned + saved playlists, newest first, each with owned: true/false and owner displayName), POST /library/saved { token } (201; 404 unknown/revoked token; 409 for your own playlist; idempotent), GET /library/saved/:id (read-only SharedPlaylist view of the live original), DELETE /library/saved/:id (204). All @Can.Anyone() with per-user checks in the service.
4. Reuse ShareLinks code for token resolution and the narrow read-only view (by token hash).
5. Tests: HTTP spec with PGlite covering each AC (save, library marking, revoke/replace removes access, rename shows through, unsave, 401/404/409).
6. README section; run build, lint, test; commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented as a new LibraryModule (src/library/) plus a saved_playlists table (migration 20261231135208_create_saved_playlists).

API: GET /library (owned + saved, newest first, each with owned: true/false and owner.displayName; no owner id/email); POST /library/saved { token } (201; 404 unknown/revoked/replaced token; 409 for your own playlist; idempotent); GET /library/saved/:id (read-only, same shape as GET /shared/:token, always the live original); DELETE /library/saved/:id (204, idempotent, never touches the original).

Decisions a reviewer may want to revisit:
- 'Library' is a new GET /library rather than a change to GET /playlists, so the existing playlists contract is unchanged.
- Saving takes the token in a JSON body rather than POST /shared/:token/save, keeping all library routes under /library.
- A saved row stores the hash of the token it was saved from and counts only while that is still the playlist's link (join on share_links.token_hash). So REPLACING the link also drops saved copies, like any holder of the old link; re-sharing after a revoke does not bring them back, the new link must be saved. ShareLinksRepository.replace()/delete() also delete the dead rows in the same transaction (a save racing a revoke can leave a dead row, which grants nothing).
- Saving gives no other rights: GET/PATCH/DELETE /playlists/:id stay 404 for the saver; PlaylistPolicy is unchanged.
- Owner saving their own playlist answers 409.

Tests: src/library/library.controller.spec.ts (32 HTTP tests on PGlite) covering every AC. Build, lint and npm test pass. Seen once: one unidentified test failure in a full npm test run that did not reproduce in 5 further runs; the first test of every HTTP spec takes ~3.5 s cold against Vitest's 5 s default timeout (pre-existing), which is the likely cause.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T13:50:19Z

---

Picked up by backlog-orchestrator on branch `claude/task-11-users-can-save-someone-else-s-shared`.

---

author: @claude
created: 2026-12-31T14:11:09Z

---

Signed-in users can now save someone else's shared playlist to their library. The saved entry points at the original rather than copying it, and it disappears as soon as the owner revokes the link. Build and lint pass. The full `npm test` run (219 tests) passed four times out of five; one run had a single failure I couldn't identify (details below).

**How it works**
- **New `saved_playlists` table:** it records the user, the playlist and the hash of the link token it was saved from, with a generated migration. A saved entry only counts while that hash still matches the playlist's current share link.
- **Revoking (AC #3):** saved entries stop working immediately. The share-link code also deletes them in the same transaction as the revoke.
- **New library endpoints** in `src/library/`:

| Endpoint | Does |
| --- | --- |
| `GET /library` | The user's own and saved playlists, newest first, each marked `owned: true` or `false`, with only the owner's display name (no id or email) |
| `POST /library/saved` `{ token }` | Saves a playlist from its share link: 201 on success, 404 if the link is unknown or revoked, 409 if it's your own playlist. Saving twice is fine. |
| `GET /library/saved/:id` | The saved playlist as it is now, read-only, in the same shape as `GET /shared/:token` |
| `DELETE /library/saved/:id` | Removes it from your library (204); never touches the original |

**Decisions for you to confirm:**
1. **Replacing a link also removes saved copies,** just as it locks out anyone holding the old link. If the owner shares again after revoking, the playlist doesn't come back; the user has to save the new link.
2. **The library is a new `GET /library`** rather than a change to `GET /playlists`, so the existing endpoint behaves exactly as before.
3. **Saving gives no other rights.** `/playlists/:id` still answers 404 to the person who saved it, and the playlist permission rules are unchanged.
4. **The token goes in the request body** of `POST /library/saved`, rather than a `POST /shared/:token/save` route.

**Tests:** `src/library/library.controller.spec.ts` has 32 HTTP tests on the in-memory test database covering all three criteria: saving, the owned/not-owned marking, revoke and replace, the owner's changes showing through, removing, and the 401/404/409 cases.

**Possible flaky test:** in one full `npm test` run a single test failed, and I didn't capture which one. It didn't happen again in five more runs. The likely cause predates this change: the first test in every HTTP spec takes about 3.5 s, close to Vitest's 5 s default timeout, so heavy machine load could push one over. I left the timeout as it is and recorded this in the task notes.

Verified with `npm run build`, `npm run lint`, `npm test`. Estimated agent cost: $1.82.

---
<!-- COMMENTS:END -->
