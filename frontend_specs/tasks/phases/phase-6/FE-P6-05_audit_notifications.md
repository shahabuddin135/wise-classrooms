```slc
@block TASK FE-P6-05
priority: medium
intent: "Audit log viewer and notification center"
scope: phase-6
estimate: 45
depends_on: [contract/audit_api.audit_api, arch/admin_ui.admin_ui_module, arch/shared_ui.shared_ui_module]

content:
  steps:
    - "Build owner audit viewer (AUDIT-01): filters + cursor pagination; actor_display (no email) + redacted metadata."
    - "Build notification center (AUDIT-02/03): list, unread badge, mark read (single/all), revalidate on focus."
acceptance_criteria:
  - "Non-owner without grant cannot access the audit viewer (403 handled)."
  - "Notification payloads show only safe display data."
  - "Unread badge count matches server unread_count."
@end
```
