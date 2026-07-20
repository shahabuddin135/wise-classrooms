```slc
@block PHASE fe_phase_3_summary
priority: high
intent: "Content Sections — overview and task order (progress tracked in task_index)"
scope: phase-3
depends_on: none

content:
  name: "Content Sections"
  description: "Announcements, resources, media sections"
  total_tasks: 3
  estimate: 135
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - FE-P3-01_announcements
    - FE-P3-02_resources
    - FE-P3-03_media
@end
```
