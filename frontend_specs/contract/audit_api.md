# Frontend CONTRACT — Audit & Notifications API Consumption (WARM)

```slc
@block CONTRACT audit_api
priority: medium
intent: "How the frontend consumes the Audit & Notifications API"
scope: file
depends_on: [arch/admin_ui.admin_ui_module, arch/shared_ui.shared_ui_module]

content:
  mirror_of: "backend_specs/contract/audit_api.audit_api"
  consume:
    - id: AUDIT-01
      screen: "owner audit log viewer"
      note: "filters + cursor pagination; render actor_display (no email) + redacted metadata."
      errors: "403 → hide/deny."
    - id: AUDIT-02
      screen: "notification center"
      note: "list + unread badge; poll or revalidate on focus."
    - id: AUDIT-03
      note: "mark read (single/all)."
    - id: AUDIT-04
      screen: "account settings → delete account"
      note: "requires reauth dialog; if owner has live portals, show 'transfer or delete portals first'."
      errors: "401 REAUTH_REQUIRED → reauth; 409 owner_must_transfer_or_delete_portals → guidance."
@end
```
