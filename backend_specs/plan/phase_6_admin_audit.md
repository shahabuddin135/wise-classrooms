# Backend PLAN — Phase 6: Admin, Audit & Notifications (WARM)

```slc
@block PLAN phase_6
priority: high
intent: "Audit logging, notifications, export, account deletion"
scope: phase
depends_on: [plan/phase_2_portals.phase_2, arch/audit.audit_module, contract/audit_api.audit_api]

content:
  goal: "Important actions are audited; members receive lightweight notifications; owners export data; users can delete accounts safely."
  milestones:
    - "M6.1 audit_logs migration + append helper wired into audited actions — task BE-P6-01"
    - "M6.2 notifications migration + create-on-event + list/read (AUDIT-02/03) — task BE-P6-02"
    - "M6.3 audit log read with owner/admin gating (AUDIT-01) — task BE-P6-03"
    - "M6.4 account deletion with owned-portal guard + reauth (AUDIT-04) — task BE-P6-04"
    - "M6.5 audit/notifications RLS (append-only, recipient-scoped) — task BE-P6-05"
  exit_criteria:
    - "Audit records not editable by members."
    - "Notifications readable only by recipient; safe payloads only."
@end
```
