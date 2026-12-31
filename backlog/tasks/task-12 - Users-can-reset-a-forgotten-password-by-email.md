---
id: TASK-12
title: Users can reset a forgotten password by email
status: In Progress
assignee:
  - '@Claude'
created_date: '2026-12-30T17:39:10Z'
updated_date: '2026-12-31T13:52:21Z'
field_updated_at:
  status: '2026-12-31T13:52:21.661Z'
  assignee: '2026-12-31T13:39:10.130Z'
  content: '2026-12-31T13:52:21.878Z'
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

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-31T13:52:21Z

---

Picked up by backlog-orchestrator on branch `claude/task-12-users-can-reset-a-forgotten-password-by`.

---
<!-- COMMENTS:END -->
