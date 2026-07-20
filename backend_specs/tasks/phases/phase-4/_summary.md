```slc
@block PHASE be_phase_4_summary
priority: high
intent: "Assignments & Submissions — overview and task order (progress tracked in task_index)"
scope: phase-4
depends_on: none

content:
  name: "Assignments & Submissions"
  description: "Assignments, submissions, versions, private files, review state machine"
  total_tasks: 7
  estimate: 360
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P4-01_assignments_crud
    - BE-P4-02_submissions_schema
    - BE-P4-03_upload_target
    - BE-P4-04_submit_resubmit
    - BE-P4-05_review_queue
    - BE-P4-06_signed_file_access
    - BE-P4-07_submissions_rls
@end
```
