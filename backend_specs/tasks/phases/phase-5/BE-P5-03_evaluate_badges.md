```slc
@block TASK BE-P5-03
priority: critical
intent: "evaluate_badges server function with default rules"
scope: phase-5
estimate: 60
depends_on: [arch/gamification.gamification_module, SECURITY.security]

content:
  steps:
    - "Implement evaluate_badges(portal, user): for each active applicable badge, check rule against trusted server data."
    - "Award via user_badges (unique guard); if badge.xp_reward>0, award_xp(event_type=badge_reward, idempotency_key='badge:{badge_id}:{user_id}')."
    - "Cover default rule types: first_approved, n_approved, resource_assignment, early_bird, perfect_week, xp_milestone."
acceptance_criteria:
  - "Re-running evaluate_badges never double-awards a badge or its XP."
  - "Each default rule awards under the correct condition and not otherwise."
  - "Badge evaluation reads only server data, never client input."
@end
```
