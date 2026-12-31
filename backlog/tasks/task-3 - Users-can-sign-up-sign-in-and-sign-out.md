---
id: TASK-3
title: Users can sign up, sign in and sign out
status: Done
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T08:20:26Z'
field_updated_at:
  status: '2026-12-31T08:20:26.580Z'
  assignee: '2026-12-31T01:16:53.298Z'
  content: '2026-12-31T01:27:41.488Z'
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
  - at: '2026-12-31T01:27:41Z'
    from: In Progress
    status: In Review
  - at: '2026-12-31T08:20:26Z'
    from: In Review
    status: Done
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

author: @claude
created: 2026-12-31T01:27:41Z

---

TASK-3 is done and committed in two commits on the branch. `npm run build`, `npm run lint` and `npm test` (48 tests) all pass, and so does `npm run test:e2e`.

**What was built** (with `@nestjs/authentication` 1.1.0):
- **`POST /auth/sign-up`** creates the user with a scrypt-hashed password and returns 201. A duplicate email gets 409, whatever its letter case, because emails are trimmed and lower-cased before they're stored.
- **`POST /auth/sign-in`** returns 200 and sets an HttpOnly, Secure `__Host-sid` cookie. A wrong password and an unknown email get the same 401 body. Unknown emails are still checked against a dummy hash, so response time doesn't reveal which emails exist; a test covers this.
- **`POST /auth/sign-out`** deletes the session and clears the cookie (204). Without a session it returns 401.
- **`GET /auth/me`** returns the signed-in user, or 401.
- **Sessions survive restarts:** they're stored in a new `sessions` table in PostgreSQL. The table holds only a hash of the cookie, never the cookie itself. The store passes the package's own test suite for session stores, and the HTTP tests include a restart on the same database and a boot with `NODE_ENV=production`.
- **Migration:** `drizzle/20261231012316_create_users_and_sessions` adds the `users` and `sessions` tables. Run `npm run db:migrate` before deploying.

**Decisions for you to check:**
- **Session store:** I used PostgreSQL, which was the open question behind the task's 0.8 confidence. It needs no new infrastructure, and Redis could replace it later without changing the rest of the code.
- **Every route now needs sign-in by default:** the package's global guard does this. I marked the sample `GET /` as public. TASK-4 should import `AuthorizationModule` after `AuthModule`.
- **Sign-up doesn't sign the user in;** the client calls sign-in afterwards. The 409 reveals that an email is registered; TASK-9's rate limiting will slow anyone probing for emails.
- **Password rules:** 8–128 characters, checked at sign-up only, so a later rule change won't lock existing users out.
- **`SESSION_SECRET` is now unused:** sessions are random server-side tokens, not signed cookies. I left it in the env schema, but its comment ("used to sign session cookies") is now wrong. I suggest removing it in a follow-up.
- **Concurrency isn't really tested:** the in-memory test database has a single connection, so the store's concurrency tests don't actually run in parallel. They're worth one run against a real pooled PostgreSQL.
- **Existing type errors:** `src/db/database.spec.ts` has 3 type errors that were there before this change. They show up only when type-checking the spec files directly; build and lint don't check specs. I didn't touch them.

All of this is also in the task notes.

Verified with `npm run build`, `npm run lint`, `npm test`. Estimated agent cost: $2.14.

---
<!-- COMMENTS:END -->
