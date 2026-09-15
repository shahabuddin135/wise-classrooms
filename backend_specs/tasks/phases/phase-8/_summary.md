```slc
@block PHASE be_phase_8_summary
priority: high
intent: "Cleanup + Class Containers — overview and task order (progress tracked in task_index)"
scope: phase-8
depends_on: plan/release_2_roadmap.release_2_roadmap

content:
  name: "Cleanup + Class Containers"
  description: "Remove the broken scheduler; make classes the parent of assignments, resources and media without breaking any existing reader"
  total_tasks: 4
  estimate: 240
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P8-01_remove_broken_scheduler
    - BE-P8-02_class_content_migration
    - BE-P8-03_class_scoped_reads_actions
    - BE-P8-04_integrity_verification
@end
```
