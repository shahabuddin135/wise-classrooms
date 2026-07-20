# Backend ARCH — Audit & Notifications Module (WARM)

```slc
@block ARCH audit_module
priority: high
intent: "Audit logs and lightweight in-app notifications"
scope: file
depends_on: [arch/portals.portals_module, SECURITY.security]

content:
  data_model:
    audit_logs:
      - id: "uuid pk"
      - portal_id: "uuid not null FK portals.id"
      - actor_id: "uuid nullable FK profiles.id  # null = system"
      - action: "text not null  # e.g. portal.created, admin.added, ownership.transferred"
      - entity_type: "text nullable"
      - entity_id: "uuid nullable"
      - safe_metadata: "jsonb nullable  # redacted, no secrets/PII"
      - created_at: "timestamptz not null default now()"
    notifications:
      - id: "uuid pk"
      - portal_id: "uuid not null FK portals.id"
      - user_id: "uuid not null FK profiles.id  # recipient"
      - type: "enum(new_assignment, due_soon, submission_approved, changes_requested, badge_unlocked, level_gained, invited, role_changed)"
      - payload: "jsonb  # safe display data only"
      - read_at: "timestamptz nullable"
      - created_at: "timestamptz not null default now()"
  audited_actions:
    - "portal created / settings changed"
    - "admin added or removed"
    - "ownership transferred"
    - "content published or deleted"
    - "assignment reviewed"
    - "XP manually adjusted"
    - "portal deleted or restored"
  flows:
    write_audit: "server-side only, appended on the listed actions; safe_metadata is redacted."
    notify: "server creates notification rows on triggering events; email only for account + invitation actions (D14)."
    mark_read: "recipient marks own notifications read."
  boundaries:
    - "audit_logs not editable by normal members; readable to owner (and admins per owner-only settings)."
    - "notifications readable/writable only by the recipient (read state)."
  rls:
    - "audit_logs: insert server-only; select restricted to owner/admin per portal; no update/delete by members."
    - "notifications: user reads/updates own rows only."
@end
```
