---
id: TASK-12
title: Users can reset a forgotten password by email
status: In Review
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T14:04:57Z'
field_updated_at:
  status: '2026-12-31T14:04:57.713Z'
  assignee: '2026-12-31T13:39:10.130Z'
  content: '2026-12-31T14:04:57.496Z'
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
  - at: '2026-12-31T14:02:56Z'
    checked: {ac: [1, 2, 3]}
  - at: '2026-12-31T14:04:57Z'
    from: In Progress
    status: In Review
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
- [x] #1 Requesting a reset never reveals whether the email exists
- [x] #2 Reset links are single-use and expire
- [x] #3 Resetting the password ends existing sessions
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation notes (@claude):
- Built on @nestjs/authentication's PasswordResetService and didn't hand-roll tokens. Our code adds DrizzleEmailTokenStore (email_tokens table, new migration 20261231135446_create_email_tokens, passes the package's contract suite incl. concurrency and cap), PasswordResetMailer (the handler) and PasswordResetMail (the email).
- AC1: POST /auth/password-reset answers 202 with an empty body for every well-formed address, before the account is looked up. The lookup and the send run after the response. A malformed address gets 400, which reveals nothing about accounts. Tested: identical answers, no mail for unknown addresses, and the answer returns while the lookup is blocked.
- AC2: 256-bit tokens, stored as SHA-256 only. Consumed atomically (DELETE … RETURNING), 1h TTL. A link also dies when the password or address changes, and using one cancels the user's other links. Tested: reuse, expiry, unknown token, older link after a newer one is used.
- AC3: a reset ends every session of the user (sessions table emptied). It doesn't sign the user in. Tested with two sessions.
- Outgoing mail: added @nestjs/mail. New env vars MAIL_URL (smtp:// or smtps://) and MAIL_FROM, both required in production via envSchema. In dev, with no MAIL_URL, mail goes to the log (LogMailTransport). Ops must provide SMTP credentials before deploying: any provider with SMTP works (SES, Postmark, Resend, SendGrid…).
- Decision: the app has no web frontend, so I added GET /reset-password, a minimal static HTML page (strict CSP with hashes, no-store, no-referrer) that the email links to. It POSTs JSON to /auth/password-reset/confirm. Opening it doesn't spend the link, so mail scanners are harmless. A future frontend can serve its own page instead: change passwordReset.url in auth.module.ts.
- AuthModule now uses forRootAsync to build the link from PUBLIC_URL.
- Follow-up for TASK-9 (rate limiting, in review): throttle POST /auth/password-reset per IP and per address, against email bombing. Also POST /auth/password-reset/confirm. Not done here, to avoid conflicting with that branch.
- Possible flake, not caused by this change as far as I can tell: src/db/database.spec.ts 'is injectable in services…' timed out at 5s once under a full parallel run, then passed alone and in the next full run.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T13:52:21Z

---

Picked up by backlog-orchestrator on branch `claude/task-12-users-can-reset-a-forgotten-password-by`.

---

author: @claude
created: 2026-12-31T14:04:57Z

---

Password reset by email works, and all three acceptance criteria are met and tested. Build, lint, `npm test` (213 tests) and the e2e suite (13 tests) all pass.

**How it works:** the reset logic is `PasswordResetService` from `@nestjs/authentication`, which already handles tokens, expiry and ending sessions. My code connects it to our database and to email.

- **Endpoints:**
  - `POST /auth/password-reset {email}` answers 202 with an empty body for any well-formed address. The account lookup and the email happen after the response, so neither the answer nor its timing shows whether the address is registered (AC1). The link goes to the address stored on the account.
  - `POST /auth/password-reset/confirm {token, password}` returns 204 on success. An invalid, used or expired link gets 400. New passwords follow the sign-up rules (8–128 characters).
- **Links (AC2):** each holds a random token, and only its hash is stored, in a new `email_tokens` table (migration `20261231135446_create_email_tokens`). A link works once and for one hour. It also stops working if the password or address changes, and using one cancels the user's other links. The new database store passes the auth package's own test suite, including the concurrency checks.
- **Sessions (AC3):** a reset ends every session of the user. It doesn't sign them in; they sign in with the new password.
- **Email:** I added `@nestjs/mail`, which sends over SMTP using two new settings, `MAIL_URL` (`smtp://` or `smtps://`) and `MAIL_FROM`. Both are required in production. In development, if `MAIL_URL` is unset, emails are written to the log instead of sent.

**Decision for you:** the app has no web frontend, so the link would otherwise lead nowhere. I added `GET /reset-password`, a minimal static page with a form that sends the new password to the confirm endpoint. Opening the page doesn't use up the link, so mail scanners that follow links can't spend it. If a real frontend arrives, change `passwordReset.url` in `src/auth/auth.module.ts` to point at its page.

**Before you deploy:**
- **SMTP credentials:** someone needs to supply them; any provider that offers SMTP works.
- **Rate limiting:** the reset request endpoint isn't rate-limited, so someone could flood a user with emails. I left that to TASK-9, which is in review, to avoid conflicting with that branch.

One test, `src/db/database.spec.ts` "is injectable in services…", timed out once during a full parallel run. It passed alone and in the next full run, so it looks like a timing flake rather than something this change caused.

Everything is in the task notes and the README.

Verified with `npm run build`, `npm run lint`, `npm test`. Estimated agent cost: $2.92.

---
<!-- COMMENTS:END -->
