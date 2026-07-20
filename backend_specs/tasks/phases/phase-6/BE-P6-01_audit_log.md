```slc
@block TASK BE-P6-01
priority: high
intent: "Audit logs migration and append helper wired into audited actions"
scope: phase-6
estimate: 45
depends_on: [arch/audit.audit_module, SECURITY.security]

content:
  steps:
    - "Create audit_logs table + indexes (portal_id, action, created_at)."
    - "Implement append_audit(portal, actor, action, entity, safe_metadata) with redaction."
    - "Wire into: portal created/settings changed, admin added/removed, ownership transferred, content published/deleted, assignment reviewed, xp adjusted, portal deleted/restored."
acceptance_criteria:
  - "Every listed action writes exactly one audit row."
  - "safe_metadata contains no secrets, PII, or internal paths."
  - "Audit rows are append-only (no update/delete by members)."
@end
```
