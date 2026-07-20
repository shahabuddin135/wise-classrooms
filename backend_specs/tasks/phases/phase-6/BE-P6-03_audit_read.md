```slc
@block TASK BE-P6-03
priority: medium
intent: "Audit log read with owner/admin gating"
scope: phase-6
estimate: 30
depends_on: [contract/audit_api.audit_api, arch/audit.audit_module]

content:
  steps:
    - "Implement AUDIT-01 list portal audit log (owner; admins per owner-only setting) with filters + cursor pagination."
    - "Return actor_display (no email) and redacted safe_metadata."
acceptance_criteria:
  - "Non-owner without grant receives 403."
  - "Pagination is stable via cursor."
  - "No PII/secret leaks in returned entries."
@end
```
