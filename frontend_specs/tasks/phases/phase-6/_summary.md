```slc
@block PHASE fe_phase_6_summary
priority: high
intent: "Admin & Owner UI — overview and task order (progress tracked in task_index)"
scope: phase-6
depends_on: none

content:
  name: "Admin & Owner UI"
  description: "Edit mode, owner settings, members, custom badges/XP, audit + notifications"
  total_tasks: 5
  estimate: 255
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - FE-P6-01_edit_mode
    - FE-P6-02_owner_settings
    - FE-P6-03_member_management
    - FE-P6-04_custom_badges_xp
    - FE-P6-05_audit_notifications
@end
```
