```slc
@block TASK BE-P5-05
priority: high
intent: "Progress and badges read endpoints"
scope: phase-5
estimate: 30
depends_on: [contract/gamification_api.gamification_api, arch/gamification.gamification_module]

content:
  steps:
    - "Implement GAME-01 progress (total_xp, level, xp_into_level, xp_for_next, badge_count, recent safe events)."
    - "Implement GAME-02 my badges and GAME-04 badge catalog."
acceptance_criteria:
  - "Progress values are computed from the XP ledger/aggregate, never client input."
  - "recent_events expose no sensitive fields."
  - "Members read only their own progress/badges."
@end
```
