```slc
@block TASK BE-P5-01
priority: critical
intent: "XP, badges, user_badges, aggregate: migration + constraints"
scope: phase-5
estimate: 45
depends_on: [arch/gamification.gamification_module, SECURITY.security]

content:
  steps:
    - "Create xp_events (unique portal_id,idempotency_key), badges, user_badges (unique portal_id,user_id,badge_id), and optional leaderboard_totals aggregate."
    - "Add indexes for leaderboard queries (portal_id,user_id,created_at)."
    - "event_type + rule_type enums per arch."
acceptance_criteria:
  - "Duplicate idempotency_key insert is rejected by the unique constraint."
  - "Duplicate (portal,user,badge) award is rejected."
  - "Schema matches arch/gamification exactly."
@end
```
