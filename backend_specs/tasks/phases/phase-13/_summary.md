```slc
@block PHASE be_phase_13_summary
priority: medium
intent: "Course catalogue — overview and task order (progress tracked in task_index)"
scope: phase-13
depends_on: plan/release_2_roadmap.release_2_roadmap

content:
  name: "Course catalogue"
  description: "Modules, outcomes and class links, a forgiving Markdown importer, and the Course page; content comes from the owner"
  total_tasks: 1
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P13-01_course_catalogue
@end
```
