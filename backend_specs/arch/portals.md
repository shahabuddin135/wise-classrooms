# Backend ARCH — Portals Module (WARM)

```slc
@block ARCH portals_module
priority: critical
intent: "Portals, membership, roles, visibility, joining, ownership"
scope: file
depends_on: [arch/auth.auth_module, SECURITY.security]

content:
  data_model:
    portals:
      - id: "uuid pk"
      - owner_id: "uuid not null FK profiles.id"
      - name: "text not null"
      - slug: "text not null unique  # url-safe, lowercased"
      - description: "text nullable"
      - icon: "text nullable  # emoji or icon key"
      - cover_path: "text nullable  # storage path"
      - accent: "text nullable  # accent theme token"
      - visibility: "enum(public, unlisted, private) not null default 'private'"
      - join_mode: "enum(open, code, invite, disabled) not null default 'code'"
      - join_code_hash: "text nullable  # hashed class code, never plaintext"
      - leaderboard_visibility: "enum(everyone, members, hidden) not null default 'members'"
      - leaderboard_name_mode: "enum(full, first_initial, nickname) not null default 'first_initial'"
      - deleted_at: "timestamptz nullable  # soft delete"
      - created_at: "timestamptz not null default now()"
      - updated_at: "timestamptz not null default now()"
    portal_members:
      - portal_id: "uuid not null FK portals.id"
      - user_id: "uuid not null FK profiles.id"
      - role: "enum(owner, admin, student) not null"
      - status: "enum(invited, active, suspended) not null default 'active'"
      - nickname: "text nullable  # leaderboard nickname when enabled"
      - joined_at: "timestamptz nullable"
      - created_at: "timestamptz not null default now()"
      - pk: "(portal_id, user_id)"
  constraints:
    one_owner: "partial unique index on (portal_id) WHERE role='owner' AND status='active' — guarantees exactly one active owner."
    slug_format: "check slug matches ^[a-z0-9-]{3,40}$."
  flows:
    create_portal: "authenticated user → insert portal (owner_id=self) + portal_members(owner, active) in one transaction; generate slug + optional class code (store hash)."
    join:
      open: "member row created active immediately (verified email required)."
      code: "submit class code → compare against join_code_hash (rate-limited) → active member."
      invite: "owner/admin creates invited member; invitee accepts → active."
      disabled: "no new joins."
    regenerate_code: "owner/admin regenerates; old hash replaced."
    role_change: "owner promotes/removes admins; admins manage students (not other admins/owner)."
    transfer_ownership: "owner-only, reauth required; atomically demote old owner→admin and promote target→owner (respect one_owner constraint)."
    leave: "student may leave unless owner restricts; owner cannot leave without transfer."
    soft_delete: "owner sets deleted_at; portal hidden but restorable."
    restore: "owner clears deleted_at."
    purge: "owner-only second action, reauth required; permanent hard delete + cascade."
    export: "owner-only export of portal data."
  boundaries:
    - "All portal-scoped reads/writes verify active membership + role on the server."
    - "visibility gates viewer reads; join_mode gates joining; the two are independent."
  rls:
    - "portals: public/unlisted rows (deleted_at is null) readable by anyone; private rows readable only by active members; writes restricted to admin/owner of that portal."
    - "portal_members: readable by active members of the same portal; role/status writes restricted to owner (admins for student status only)."
  used_by:
    - "content, assignments, gamification, audit — all reference portal_id + membership."
@end
```
