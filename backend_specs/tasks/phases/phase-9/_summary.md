```slc
@block PHASE be_phase_9_summary
priority: high
intent: "Speed, caching, class pages — overview and task order (progress tracked in task_index)"
scope: phase-9
depends_on: plan/release_2_roadmap.release_2_roadmap

content:
  name: "Speed, caching, class pages"
  description: "A dashboard-style shell with a page per section and per class, inline admin editing, instant interactions, and a second security/permissions pass over everything the redesign touched"
  total_tasks: 5
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P9-01_ui_foundation
    - BE-P9-02_shell_and_pages
    - BE-P9-03_caching_and_optimistic_ui
    - BE-P9-04_audit_round_two
    - BE-P9-05_tours_and_visual_qa
@end
```
