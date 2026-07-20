```slc
@block TASK BE-P6-02
priority: high
intent: "Notifications migration, create-on-event, list/read"
scope: phase-6
estimate: 45
depends_on: [contract/audit_api.audit_api, arch/audit.audit_module]

content:
  steps:
    - "Create notifications table + indexes (user_id, portal_id, read_at)."
    - "Emit notifications on: new_assignment, due_soon, submission_approved, changes_requested, badge_unlocked, level_gained, invited, role_changed."
    - "Implement AUDIT-02 list (with unread_count) and AUDIT-03 mark read."
acceptance_criteria:
  - "Payloads carry safe display data only (no internal ids/secrets)."
  - "A user reads/updates only their own notifications."
  - "unread_count matches actual unread rows."
@end
```
