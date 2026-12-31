---
id: TASK-7
title: Owners can create and revoke a share link for a playlist
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T11:47:37Z'
field_updated_at:
  status: '2026-12-31T11:42:13.594Z'
  assignee: '2026-12-31T01:17:36.990Z'
  content: '2026-12-31T11:47:37.514Z'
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
  - at: '2026-12-31T11:47:37Z'
    checked: {ac: [1, 2, 3, 4]}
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
- [x] #1 POST /playlists/:id/share-link returns a URL with a random, unguessable token
- [x] #2 DELETE /playlists/:id/share-link revokes it and old links stop working
- [x] #3 Only the owner can create or revoke the link
- [x] #4 Tokens are not derivable from playlist IDs
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Schema: share_links table (playlist_id PK -> playlists ON DELETE CASCADE, token_hash unique, created_at); generate the migration with drizzle-kit.
2. Config: optional PUBLIC_URL (http/https) used to build absolute share URLs; required when NODE_ENV=production, defaults to http://localhost:PORT otherwise. Update .env.example and env schema tests.
3. PlaylistPolicy gains a 'share' ability (owner only).
4. src/share-links/: token helper (32 random bytes from node:crypto, base64url; only its SHA-256 is stored), ShareLinksRepository (upsert/rotate, delete, find playlist by token), ShareLinksService (404 unless the caller may view the playlist, 403 unless they may share; resolve(token) for TASK-8), ShareLinksController: POST /playlists/:id/share-link (201 { url, createdAt }; replaces any existing link) and DELETE /playlists/:id/share-link (204).
5. Tests: HTTP spec for create/rotate/revoke/owner-only/anonymous, token unrelated to the playlist id, revoked and rotated tokens no longer resolve; policy and env schema unit tests.
6. README section; run build, lint, test; commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decisions for the reviewer:
- Link format: <PUBLIC_URL>/shared/<token>, matching TASK-8's GET /shared/:token. New env var PUBLIC_URL (http/https); required when NODE_ENV=production, defaults to http://localhost:$PORT otherwise. Building the URL from the request's Host header was rejected (spoofable).
- Token: 32 bytes from crypto.randomBytes, base64url (43 chars). Only its SHA-256 is stored (share_links.token_hash), like session tokens, so a DB leak doesn't leak working links. Consequence: the link is shown only in the POST response; there is no GET for the current link. An owner who lost it creates a new one.
- One link per playlist (share_links.playlist_id is the PK). POST replaces the existing link in a single upsert, so the old token stops working (rotation). DELETE is idempotent: 204 even when there is no link.
- No expiry: the task's confidence note says expiry is undecided, and no AC asks for it. Links are removed with their playlist (ON DELETE CASCADE).
- Authorization: new PlaylistPolicy.share ability (owner only). 404 for a playlist the caller can't view, 403 for one they can view but not share, same pattern as PATCH/DELETE. POST responses carry Cache-Control: no-store.
- AC #2 ('old links stop working'): the public GET /shared/:token is TASK-8. This task adds ShareLinksService.findPlaylistIdByToken() (exported from ShareLinksModule) for TASK-8 to use; tests assert revoked/replaced tokens resolve to null through it.
- PlaylistsModule now exports PlaylistsService; ShareLinksService reuses its findOne() for the visibility check.
- Pre-existing, unrelated: 'tsc --noEmit -p tsconfig.json' reports 3 errors in src/db/database.spec.ts (spec files are not part of the build; lint/build/test pass).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T11:42:13Z

---

Picked up by backlog-orchestrator on branch `claude/task-7-owners-can-create-and-revoke-a-share`.

---
<!-- COMMENTS:END -->
