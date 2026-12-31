---
id: TASK-3
title: Users can sign up, sign in and sign out
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T01:23:04Z'
field_updated_at:
  status: '2026-12-31T01:21:44.604Z'
  assignee: '2026-12-31T01:16:53.298Z'
  content: '2026-12-31T01:23:04.067Z'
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
- [ ] #1 POST /auth/sign-up creates a user with a hashed password and rejects duplicate emails
- [ ] #2 POST /auth/sign-in sets a session cookie; wrong credentials return 401 without revealing which field was wrong
- [ ] #3 POST /auth/sign-out ends the session
- [ ] #4 GET /auth/me returns the signed-in user or 401
- [ ] #5 Sessions persist across app restarts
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

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T01:21:44Z

---

Picked up by backlog-orchestrator on branch `claude/task-3-users-can-sign-up-sign-in-and-sign-out`.

---
<!-- COMMENTS:END -->
