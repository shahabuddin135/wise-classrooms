```slc
@block PHASE fe_phase_5_summary
priority: high
intent: "Gamification UI — overview and task order (progress tracked in task_index)"
scope: phase-5
depends_on: none

content:
  name: "Gamification UI"
  description: "Progress/level, badges, leaderboard, celebrations"
  total_tasks: 3
  estimate: 120
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - FE-P5-01_progress_badges
    - FE-P5-02_leaderboard
    - FE-P5-03_celebrations
@end
```
