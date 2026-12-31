---
id: TASK-4
title: Protect every route by default with owner-based authorization
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T08:24:31Z'
field_updated_at:
  status: '2026-12-31T08:20:34.575Z'
  assignee: '2026-12-31T01:17:07.440Z'
  content: '2026-12-31T08:24:31.639Z'
labels:
  - rice
  - auth
  - security
milestone: m-0
dependencies:
  - TASK-3
decisions:
  - decision-1
priority: high
type: feature
ordinal: 4000
workflow_history:
  - at: '2026-12-30T17:39:09Z'
    status: To Do
  - at: '2026-12-31T08:20:34Z'
    from: To Do
    status: In Progress
  - at: '2026-12-31T08:24:31Z'
    checked: {ac: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=100 I=2 C=0.8 E=1 → 160.0

- Reach: applies to every request
- Impact: high: prevents users reading or editing others' private playlists
- Confidence: medium: policy shape will evolve with sharing roles
- Effort: about a week

Global auth guard with an explicit @Public() opt-out, and @nestjs/authorization policies so only a playlist's owner can change it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Routes require a signed-in user unless marked @Public()
- [x] #2 A policy allows only the owner to update or delete a playlist
- [x] #3 Unauthorized access returns 403 and unauthenticated returns 401
- [x] #4 Tests cover owner, other user and anonymous access
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add @nestjs/authorization and import AuthorizationModule.forRoot() in AppModule right after AuthModule (authentication guard runs first: 401 before any policy).
2. Mark the authenticated-only auth routes (GET /auth/me, POST /auth/sign-out) with @Can.Anyone(); sign-up, sign-in and GET / stay @Public(). Every other route is denied unless it declares @Can()/@Can.Anyone()/@Public().
3. Add src/playlists/playlist.policy.ts: PlaylistPolicy with record abilities update(user, playlist) and delete(user, playlist) that allow only playlist.ownerId === user.id. Typed against a minimal { ownerId } shape so TASK-5 can pass its playlist rows without this task creating the playlists table. Register it in a new PlaylistsModule that TASK-5 will grow.
4. Tests: unit tests for PlaylistPolicy (owner allowed, other user denied); HTTP tests on the real AppModule with a test-only controller that calls AuthorizationService.authorize(PlaylistPolicy, ...) to prove owner 200, other user 403, anonymous 401; a test that an undecorated route is 401 for guests and 403 for signed-in users; existing auth tests keep passing (me/sign-out still 200/204).
5. Document the convention (deny by default, @Public, @Can.Anyone, record checks in services) in README; run build, lint, test.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- No playlists table yet: TASK-5 creates it. PlaylistPolicy (src/playlists/playlist.policy.ts) is typed against a minimal { ownerId } shape (OwnedPlaylist), so TASK-5 can pass its rows as they are. PlaylistsModule only registers the policy for now; TASK-5 grows it.
- The update/delete abilities are record abilities, meant for AuthorizationService.authorize() in the service after a 404 check, not for @Can() on the route (the guard has no record). TASK-5's PATCH/DELETE should be @Can.Anyone() + authorize() in the service, as the README shows.
- HTTP tests (src/playlists/playlist-authorization.spec.ts) boot the real AppModule on PGlite with a test-only ProbeController and an in-memory FakePlaylists store, to prove owner 204, other user 403, anonymous 401, missing 404, undeclared route 401/403, @Public() 200. Replace them with tests on the real endpoints in TASK-5 if preferred.
- GET /auth/me and POST /auth/sign-out now carry @Can.Anyone(); without it AuthorizationModule answers 403. The app's startup log lists no undeclared handlers.
- The session cookie provider sends no WWW-Authenticate header on 401, so tests assert the status and body only.
- @nestjs/authorization installed at 1.0.0.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T08:20:34Z

---

Picked up by backlog-orchestrator on branch `claude/task-4-protect-every-route-by-default-with`.

---
<!-- COMMENTS:END -->
