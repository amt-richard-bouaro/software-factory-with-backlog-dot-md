---
id: decision-1
title: Use RICE for issue triage and prioritisation
date: '2026-12-30T17:29:28Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Backlog.md has a coarse High/Medium/Low priority field and no built-in way to compare tasks. We need one consistent, explainable rule for triage and ordering.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
All tasks are scored with RICE (Reach × Impact × Confidence ÷ Effort) using the scales in AGENTS.md. Score maps to priority: High ≥ 50, Medium 15–49.9, Low < 15. The board is ordered by score via ordinal.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Every task carries its RICE factors and score in its description, so priorities can be audited and re-scored. Thresholds may need tuning once real usage data exists.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
MoSCoW, ICE, gut-feel priority.
<!-- SECTION:ALTERNATIVES:END -->

