---
id: TASK-12
title: Users can reset a forgotten password by email
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T13:54:34Z'
field_updated_at:
  status: '2026-12-31T13:52:21.661Z'
  assignee: '2026-12-31T13:39:10.130Z'
  content: '2026-12-31T13:54:34.000Z'
labels:
  - rice
  - auth
milestone: m-1
dependencies:
  - TASK-3
decisions:
  - decision-1
priority: medium
type: feature
ordinal: 12000
workflow_history:
  - at: '2026-12-30T17:39:11Z'
    status: To Do
  - at: '2026-12-31T13:52:21Z'
    from: To Do
    status: In Progress
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=20 I=2 C=0.8 E=2 → 16.0

- Reach: users who forget their password in a quarter
- Impact: high for them: otherwise locked out
- Confidence: medium
- Effort: two weeks incl. outgoing email setup

Email a single-use, expiring reset link; needs outgoing email (@nestjs/mail).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Requesting a reset never reveals whether the email exists
- [ ] #2 Reset links are single-use and expire
- [ ] #3 Resetting the password ends existing sessions
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Use @nestjs/authentication's built-in PasswordResetService. It answers before the account lookup, uses 256-bit single-use hashed tokens that expire after 1h, is bound to the account's address and current password hash, and ends every session on reset.
2. Add an email_tokens table (schema + drizzle migration) and DrizzleEmailTokenStore registered as the emailTokens store (atomic DELETE … RETURNING consume, expired-token cleanup, size cap). Run the package's contract suite against it.
3. Outgoing email with @nestjs/mail: MAIL_URL (smtp:// or smtps://) and MAIL_FROM env vars, both required in production. Outside production with no MAIL_URL, mail is logged (LogMailTransport). Update env.schema, its spec and .env.example.
4. PasswordResetMail (mail class, HTML + text) and PasswordResetMailer (PasswordResetHandler: findUser/send/updatePassword over UsersRepository + Mailer).
5. Switch AuthModule to forRootAsync so passwordReset.url = <PUBLIC_URL>/reset-password.
6. Endpoints: POST /auth/password-reset {email} -> 202 for every well-formed address. POST /auth/password-reset/confirm {token, password} -> 204, or 400 for an unknown, used or expired link (same sign-up password rules). GET /reset-password: a minimal static page with a form that POSTs to the confirm endpoint, so the emailed link opens something (no-store, no-referrer, CSP).
7. HTTP tests (PGlite + InMemoryMailTransport): identical answers for known and unknown emails, mail only to known ones, the answer doesn't wait on the lookup, a link works once, an expired link fails, a newer password invalidates older links, a reset ends all sessions and the new password signs in. Keep the existing production-start test passing.
8. README auth table + notes; build, lint, test.
<!-- SECTION:PLAN:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T13:52:21Z

---

Picked up by backlog-orchestrator on branch `claude/task-12-users-can-reset-a-forgotten-password-by`.

---
<!-- COMMENTS:END -->
