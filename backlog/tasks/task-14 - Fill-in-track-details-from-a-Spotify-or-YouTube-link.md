---
id: TASK-14
title: Fill in track details from a Spotify or YouTube link
status: To Do
assignee: []
created_date: '2026-12-30T17:39:11Z'
labels:
  - rice
  - playlists
milestone: m-1
dependencies:
  - TASK-6
decisions:
  - decision-1
priority: low
type: feature
ordinal: 14000
workflow_history:
  - at: '2026-12-30T17:39:11Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RICE: R=70 I=1 C=0.5 E=3 → 11.7

- Reach: most users add tracks
- Impact: medium: saves typing
- Confidence: low: provider APIs, quotas and terms not yet checked
- Effort: about three weeks incl. two providers

Paste a link and pre-fill title, artist and duration from the provider.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Pasting a supported link pre-fills track fields
- [ ] #2 Unsupported or failed lookups fall back to manual entry
- [ ] #3 Provider credentials come from config
<!-- AC:END -->
