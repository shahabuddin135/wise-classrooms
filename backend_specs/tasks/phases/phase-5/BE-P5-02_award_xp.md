```slc
@block TASK BE-P5-02
priority: critical
intent: "award_xp server function and level curve"
scope: phase-5
estimate: 45
depends_on: [arch/gamification.gamification_module, CONSTRAINTS.limits]

content:
  steps:
    - "Implement award_xp(portal, user, amount, event_type, refs, reason, idempotency_key): insert xp_event ON CONFLICT DO NOTHING; update aggregate; return applied bool."
    - "Implement level_for_xp(xp) using default curve [0,100,250,450,700,...]; return {level, xp_into_level, xp_for_next}."
    - "Ensure award_xp is the ONLY write path for xp_events (server/service context)."
acceptance_criteria:
  - "Concurrent identical award_xp calls apply exactly once (idempotent under race)."
  - "level_for_xp returns correct level + next-level delta at boundary values."
  - "No client path can insert xp_events."
@end
```
