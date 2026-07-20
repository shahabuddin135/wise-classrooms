```slc
@block TASK BE-P0-03
priority: critical
intent: "Base migration for enums, profiles, portals, portal_members"
scope: phase-0
estimate: 60
depends_on: [arch/auth.auth_module, arch/portals.portals_module]

content:
  steps:
    - "Create enum types: visibility, join_mode, leaderboard_visibility, leaderboard_name_mode, member_role, member_status."
    - "Create profiles table (id=auth.users.id FK, display_name, username unique, avatar_url, timestamps)."
    - "Create portals table with all fields incl. slug unique, join_code_hash, deleted_at."
    - "Create portal_members (pk portal_id,user_id; role; status; nickname; joined_at)."
    - "Add slug format check + indexes (portals.slug, portal_members.user_id, portal_members.portal_id)."
acceptance_criteria:
  - "Migration applies + rolls back cleanly."
  - "Foreign keys + unique constraints match arch/portals + arch/auth."
  - "slug check constraint rejects invalid slugs."
@end
```
