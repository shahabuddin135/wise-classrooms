```slc
@block PHASE be_phase_5_summary
priority: high
intent: "Gamification — overview and task order (progress tracked in task_index)"
scope: phase-5
depends_on: none

content:
  name: "Gamification"
  description: "XP ledger, levels, badges, leaderboard with idempotent awards"
  total_tasks: 8
  estimate: 360
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P5-01_gamification_schema
    - BE-P5-02_award_xp
    - BE-P5-03_evaluate_badges
    - BE-P5-04_approval_wiring
    - BE-P5-05_progress_read
    - BE-P5-06_leaderboard
    - BE-P5-07_custom_badges_xp_adjust
    - BE-P5-08_gamification_rls_seed
@end
```
