---
id: TASK-9
title: Rate-limit sign-in, sign-up and share-link endpoints
status: In Review
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T13:52:04Z'
field_updated_at:
  status: '2026-12-31T13:52:04.968Z'
  assignee: '2026-12-31T13:38:42.125Z'
  content: '2026-12-31T13:52:04.740Z'
labels:
  - rice
  - security
milestone: m-0
dependencies:
  - TASK-3
decisions:
  - decision-1
priority: medium
type: feature
ordinal: 9000
workflow_history:
  - at: '2026-12-30T17:39:10Z'
    status: To Do
  - at: '2026-12-31T13:39:06Z'
    from: To Do
    status: In Progress
  - at: '2026-12-31T13:50:20Z'
    checked: {ac: [1, 2, 3]}
  - at: '2026-12-31T13:52:04Z'
    from: In Progress
    status: In Review
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=100 I=0.25 C=0.8 E=0.5 → 40.0

- Reach: protects every account
- Impact: minimal visible effect; reduces brute force and token guessing
- Confidence: medium
- Effort: half a week with @nestjs/throttler

Add @nestjs/throttler with tighter limits on auth and public share endpoints.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Auth endpoints are limited per IP and per email
- [x] #2 GET /shared/:token is limited per IP
- [x] #3 Exceeding a limit returns 429 with Retry-After
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add @nestjs/throttler.
2. New src/rate-limit/ module: one ThrottlerModule with named throttlers: 'default' (100/min per IP, every route), 'auth-ip' (10/min per IP) and 'auth-email' (5/min per normalised email from the body) for routes marked @AuthRateLimit(), 'share-ip' (30/min per IP) for routes marked @ShareRateLimit(). Route-specific throttlers skip routes that don't carry their marker.
3. Subclass ThrottlerGuard so every 429 also sends the plain Retry-After header (named throttlers only send Retry-After-<name>), and register it as APP_GUARD in a module imported before AuthModule so anonymous/failed requests are counted too.
4. Mark POST /auth/sign-up, POST /auth/sign-in with @AuthRateLimit() and GET /shared/:token with @ShareRateLimit().
5. Focused HTTP tests (Vitest + test DB) for per-IP and per-email limits on auth, per-IP on /shared/:token, email normalisation, 429 + Retry-After.
6. Run build, lint, test; note deployment caveats (in-memory counts, trust proxy) on the task.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented in src/rate-limit/ (RateLimitModule, RateLimitGuard, RATE_LIMITS with @AuthRateLimit()/@ShareRateLimit() markers).

Limits (no numbers were specified, so I picked these; they are constants in src/rate-limit/rate-limits.ts, not env vars):
- every route: 100 requests/min per IP (the baseline the 'tighter' limits are tighter than)
- POST /auth/sign-in and POST /auth/sign-up: 10/min per IP and 5/min per email, each route counted separately. The email is trimmed and lower-cased like the schemas do. Requests with no usable email skip the per-email limit (validation answers 400) but still count per IP.
- GET /shared/:token: 30/min per IP. 404s for unknown tokens count too.

Decisions:
- Named throttlers only send Retry-After-<name>, so RateLimitGuard (a ThrottlerGuard subclass) also sets a plain Retry-After (seconds) on every 429.
- RateLimitModule is imported before AuthModule, so the guard runs before authentication and requests that authentication then refuses are counted too. Anonymous traffic over the limit gets 429 before 401.
- Trade-off: the per-email limit lets anyone stop a given account signing in for up to a minute by sending 5 bad attempts. That is the usual price of per-account limiting.

Before production (not done here):
- Counts are kept in process memory, per instance. With more than one instance, use shared storage such as Redis (ThrottlerModule's 'storage' option).
- main.ts does not set 'trust proxy'. Behind a load balancer every client has the proxy's IP and shares one per-IP budget. Set app.set('trust proxy', ...) to match the real deployment. Setting it without a proxy would let clients fake their IP through X-Forwarded-For.

Tests: src/rate-limit/rate-limit.spec.ts (11 HTTP tests). npm run build, npm run lint, npm test and npm run test:e2e pass. Once in four full runs, the first test in src/db/database.spec.ts failed (it looked like a timeout while the whole suite ran in parallel); it passed on every rerun and on its own. That file is unchanged.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T13:39:06Z

---

Picked up by backlog-orchestrator on branch `claude/task-9-rate-limit-sign-in-sign-up-and-share`.

---

author: @claude
created: 2026-12-31T13:52:04Z

---

I added rate limiting with `@nestjs/throttler` 6.8. All three acceptance criteria are met and checked off on the task, and the work is committed on the branch in two commits.

**Limits per route.** The task gave no numbers, so I picked these. They are fixed values in `src/rate-limit/rate-limits.ts`, not settings you can change through environment variables.

| Route | Limit |
| --- | --- |
| Every route (a baseline for the tighter limits) | 100 requests a minute per IP |
| `POST /auth/sign-in`, `POST /auth/sign-up` | 10 a minute per IP, and 5 a minute per email |
| `GET /shared/:token` | 30 a minute per IP; failed guesses at unknown tokens count too |

- **Per-email counting:** the email is trimmed and lower-cased the same way sign-up and sign-in already do it, so `Ann@Example.com` and `ann@example.com` share one counter. Sign-in and sign-up each have their own budget.
- **`Retry-After`:** the library only sends the plain `Retry-After` header for its unnamed limit. A small subclass of its guard (`RateLimitGuard`) now adds it, in seconds, to every 429.
- **Order:** the rate-limit check runs before sign-in checks, so requests that would be refused as not signed in are still counted. An anonymous client over the limit gets 429 rather than 401.

**For the reviewer:**
- **Account lockout:** anyone can stop a given account from signing in for up to a minute by sending 5 bad attempts with its email. That is the usual cost of limiting per account.
- **Not ready for several servers or a proxy yet:** counts are kept in memory on each server, so more than one instance needs shared storage such as Redis. `main.ts` also doesn't set `trust proxy`, so behind a load balancer every client would share the proxy's IP and one budget. I didn't set it, because the right value depends on the deployment, and setting it without a proxy would let clients fake their IP.

**Tests:** 11 new HTTP tests in `src/rate-limit/rate-limit.spec.ts`. `npm run build`, `npm run lint`, `npm test` and `npm run test:e2e` all pass. In one of four full test runs, the first test in `src/db/database.spec.ts`, which I didn't touch, failed; it looked like a timeout while the whole suite ran in parallel. It passed on the other three runs, and the details are in the task notes.

Verified with `npm run build`, `npm run lint`, `npm test`. Estimated agent cost: $1.15.

---
<!-- COMMENTS:END -->
