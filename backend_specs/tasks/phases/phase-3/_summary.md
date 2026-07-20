```slc
@block PHASE be_phase_3_summary
priority: high
intent: "Content — overview and task order (progress tracked in task_index)"
scope: phase-3
depends_on: none

content:
  name: "Content"
  description: "Announcements, resources, media with publishing and allowlisted embeds"
  total_tasks: 4
  estimate: 180
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P3-01_announcements
    - BE-P3-02_resources
    - BE-P3-03_media
    - BE-P3-04_content_rls
@end
```
