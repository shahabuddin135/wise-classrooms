# Backend CONTRACT — Audit & Notifications API (WARM)

```slc
@block CONTRACT audit_api
priority: medium
intent: "Audit log read, notifications, account deletion"
scope: file
depends_on: [arch/audit.audit_module, arch/portals.portals_module, SECURITY.security]

content:
  endpoints:
    - id: AUDIT-01
      op: "List portal audit log"
      method: "GET /api/portals/:id/audit"
      auth: "session + owner (admins per owner-only setting)"
      request: "query: { action?, since?, cursor? }"
      response: "200 { entries: [{ action, actor_display, entity_type, entity_id, safe_metadata, created_at }], next_cursor? }"
      errors: [403 FORBIDDEN]
      notes: "safe_metadata is redacted; no secrets/PII/internal paths."

    - id: AUDIT-02
      op: "List my notifications"
      method: "GET /api/notifications"
      auth: "session"
      request: "query: { portal_id?, unread_only? }"
      response: "200 { notifications: [...], unread_count }"

    - id: AUDIT-03
      op: "Mark notification(s) read"
      method: "POST /api/notifications/read"
      auth: "session"
      request: "{ ids?: [uuid], all?: bool }"
      response: "200 { ok: true }"

    - id: AUDIT-04
      op: "Delete my account"
      method: "DELETE /api/me"
      auth: "session + recent reauth"
      request: "{ confirm: true }"
      response: "200 { deleted: true }"
      errors: [401 REAUTH_REQUIRED, 409 owner_must_transfer_or_delete_portals]
      notes: "Owned portals must be transferred or deleted first; data-privacy requirement."
@end
```
