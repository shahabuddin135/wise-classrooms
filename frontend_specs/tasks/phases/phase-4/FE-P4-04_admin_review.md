```slc
@block TASK FE-P4-04
priority: critical
intent: "Admin review queue and review action"
scope: phase-4
estimate: 60
depends_on: [contract/submissions_api.submissions_api, arch/assignments_ui.assignments_ui_module, arch/admin_ui.admin_ui_module]

content:
  steps:
    - "Build review queue (SUB-04) filterable by status; open a submission with versions + feedback (SUB-06)."
    - "View files via short-lived signed URL (SUB-08); never store raw paths."
    - "Review action (SUB-05): feedback + approve/request-changes/reject; bonus XP field requires reason when >0; show applied XP + badges on approve."
acceptance_criteria:
  - "Approve reflects awarded XP once + any unlocked badges."
  - "422 bonus_reason_required blocks submit until a reason is entered."
  - "A reviewer cannot open another portal's submissions."
@end
```
