```slc
@block PHASE be_phase_11_summary
priority: high
intent: "Smart scheduler + calendar — overview and task order (progress tracked in task_index)"
scope: phase-11
depends_on: plan/release_2_roadmap.release_2_roadmap

content:
  name: "Smart scheduler + calendar"
  description: "Recurring classes in a real time zone, safe per-class moves and cancellations, a calendar in each viewer's own time, and live updates"
  total_tasks: 1
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P11-01_scheduler_calendar_live
@end
```
