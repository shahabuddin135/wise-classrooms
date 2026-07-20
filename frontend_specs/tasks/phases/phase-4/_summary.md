```slc
@block PHASE fe_phase_4_summary
priority: high
intent: "Assignments & Submissions UI — overview and task order (progress tracked in task_index)"
scope: phase-4
depends_on: none

content:
  name: "Assignments & Submissions UI"
  description: "Assignment views, submission + upload, history, admin review"
  total_tasks: 4
  estimate: 210
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - FE-P4-01_assignment_list
    - FE-P4-02_submission_form
    - FE-P4-03_submission_history
    - FE-P4-04_admin_review
@end
```
