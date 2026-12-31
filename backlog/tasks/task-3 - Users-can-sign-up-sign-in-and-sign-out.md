---
id: TASK-3
title: Users can sign up, sign in and sign out
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T01:27:08Z'
field_updated_at:
  status: '2026-12-31T01:21:44.604Z'
  assignee: '2026-12-31T01:16:53.298Z'
  content: '2026-12-31T01:27:08.912Z'
labels:
  - rice
  - auth
milestone: m-0
dependencies:
  - TASK-2
decisions:
  - decision-1
priority: high
type: feature
ordinal: 3000
workflow_history:
  - at: '2026-12-30T17:39:09Z'
    status: To Do
  - at: '2026-12-31T01:21:44Z'
    from: To Do
    status: In Progress
  - at: '2026-12-31T01:27:08Z'
    checked: {ac: [1, 2, 3, 4, 5]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=100 I=3 C=0.8 E=2 → 120.0

- Reach: every user who creates or shares a playlist needs an account
- Impact: massive: nothing personal works without it
- Confidence: medium: session store choice still open
- Effort: about two weeks incl. users table and tests

Users table plus email/password sign-up, sign-in, sign-out and current-user endpoints with @nestjs/authentication and session cookies. Passwords hashed; timing-safe checks.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 POST /auth/sign-up creates a user with a hashed password and rejects duplicate emails
- [x] #2 POST /auth/sign-in sets a session cookie; wrong credentials return 401 without revealing which field was wrong
- [x] #3 POST /auth/sign-out ends the session
- [x] #4 GET /auth/me returns the signed-in user or 401
- [x] #5 Sessions persist across app restarts
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Install @nestjs/authentication (first-party; scrypt PasswordHasher, server-side sessions, global guard).
2. Schema: users (uuid id, unique lower-cased email, password_hash, created_at) and sessions (SHA-256 id, user_id FK cascade, created/expires/last_active, mfa, metadata jsonb; indexes on user_id and expires_at). Generate the migration with drizzle-kit.
3. UsersRepository: create (insert, map unique violation 23505 to 409), findById, findCredentials (hash never leaves the repository).
4. DrizzleSessionStore implementing SessionStore on PostgreSQL, registered with AuthenticationStorage, so sessions survive restarts (AC5); verify it with authenticationStoreContract (sessions, concurrent) on PGlite.
5. AuthModule: AuthenticationModule.forRoot (session cookie), SessionAuth provider, CredentialsService (timing-safe verify via PasswordHasher.verify with a dummy hash for unknown emails), AuthController: POST /auth/sign-up (201/409), POST /auth/sign-in (200, cookie, generic 401), POST /auth/sign-out (204, 401 without session), GET /auth/me (user or 401). Zod bodies via a global StandardSchemaValidationPipe (APP_PIPE).
6. Mark the sample GET / @Public() since the guard now closes every route.
7. Tests: HTTP specs with supertest on PGlite covering AC1-5 (restart = new app on the same database), store contract spec; update README/.env.example. Run build, lint, test.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation notes for the reviewer:
- Auth uses @nestjs/authentication 1.1.0 (SessionCookieProvider, SignInService, PasswordHasher/scrypt). Its global guard now closes every route; the sample GET / is marked @Public(). TASK-4 adds authorization on top: import AuthorizationModule after AuthModule.
- Session store choice (the open question behind C=0.8): PostgreSQL via a DrizzleSessionStore on the existing database, no new infrastructure. It passes the package's authenticationStoreContract suite (sessions, concurrent). PGlite is single-connection, so the concurrency cases don't really race in tests; worth one run against a pooled PostgreSQL. Redis can replace it later behind the same SessionStore interface.
- Sessions table stores the SHA-256 of the cookie token only; cookie is __Host-sid (HttpOnly, Secure, SameSite=Lax); defaults: 7 days absolute, 1 day idle. getSession() joins the user so each request costs one query; a deleted user ends the session (FK cascade + validate returns null).
- Emails are trimmed and lower-cased before storage, so the unique constraint is case-insensitive. Passwords: 8-128 characters at sign-up only; sign-in accepts any non-empty password so later rule changes don't lock users out.
- Sign-up returns 201 with the user and does NOT sign in (the client calls sign-in). Duplicate email returns 409, which reveals that an email is registered; acceptable for now, TASK-9 rate-limits sign-up.
- Sign-in: unknown email and wrong password give the same 401 body; PasswordHasher.verify() runs a dummy hash for unknown emails (tested). Cross-site sign-in posts are refused (403) by SignInService.
- SESSION_SECRET (from TASK-1) is not used: these sessions are random server-side tokens, not signed cookies. Left in the env schema to avoid changing TASK-1's config; its comment ('used to sign session cookies') is now inaccurate. Suggest removing it in a follow-up.
- Pre-existing: npx tsc -p tsconfig.json reports 3 type errors in src/db/database.spec.ts (db.execute result typed unknown); nest build and lint don't check specs, so they're unaffected. Not touched here.
- Migration: drizzle/20261231012316_create_users_and_sessions. Run npm run db:migrate before starting this version.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T01:21:44Z

---

Picked up by backlog-orchestrator on branch `claude/task-3-users-can-sign-up-sign-in-and-sign-out`.

---
<!-- COMMENTS:END -->
