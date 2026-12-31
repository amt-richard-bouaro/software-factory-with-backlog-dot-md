---
id: TASK-3
title: Users can sign up, sign in and sign out
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:09Z'
updated_date: '2026-12-31T01:21:44Z'
field_updated_at:
  status: '2026-12-31T01:21:44.604Z'
  assignee: '2026-12-31T01:16:53.298Z'
  content: '2026-12-31T01:21:44.687Z'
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

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T01:21:44Z

---

Picked up by backlog-orchestrator on branch `claude/task-3-users-can-sign-up-sign-in-and-sign-out`.

---
<!-- COMMENTS:END -->
