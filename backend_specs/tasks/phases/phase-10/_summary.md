```slc
@block PHASE be_phase_10_summary
priority: high
intent: "Secure submission formats — overview and task order (progress tracked in task_index)"
scope: phase-10
depends_on: plan/release_2_roadmap.release_2_roadmap

content:
  name: "Secure submission formats"
  description: "Word, PDF, Markdown and text submissions, verified from their bytes, served without ever rendering untrusted documents in the app's origin"
  total_tasks: 1
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P10-01_secure_submission_formats
@end
```
