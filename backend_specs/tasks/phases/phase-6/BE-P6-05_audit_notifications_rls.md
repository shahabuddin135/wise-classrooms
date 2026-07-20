```slc
@block TASK BE-P6-05
priority: high
intent: "RLS for audit logs and notifications"
scope: phase-6
estimate: 30
depends_on: [arch/audit.audit_module, SECURITY.security]

content:
  steps:
    - "audit_logs: INSERT server-only; SELECT restricted to owner/admin per portal; no member UPDATE/DELETE."
    - "notifications: user SELECT/UPDATE own rows only; INSERT server-only."
acceptance_criteria:
  - "Normal members cannot edit or delete audit rows."
  - "A user cannot read another user's notifications."
  - "RLS tests (P7) cover both tables."
@end
```
