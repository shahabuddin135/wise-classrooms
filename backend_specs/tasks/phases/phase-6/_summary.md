```slc
@block PHASE be_phase_6_summary
priority: high
intent: "Admin, Audit & Notifications — overview and task order (progress tracked in task_index)"
scope: phase-6
depends_on: none

content:
  name: "Admin, Audit & Notifications"
  description: "Audit logging, notifications, export, account deletion"
  total_tasks: 5
  estimate: 180
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P6-01_audit_log
    - BE-P6-02_notifications
    - BE-P6-03_audit_read
    - BE-P6-04_account_deletion
    - BE-P6-05_audit_notifications_rls
@end
```
