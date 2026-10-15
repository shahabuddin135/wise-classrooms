# Backend ARCH — Index (HOT)

> Router for backend architecture modules. Loaded once per session. Load a
> module file only when a task's `depends_on` points into it.

```slc
@block INDEX arch_index
priority: critical
intent: "Backend architecture module router"
scope: file
depends_on: none

read_order:
  - arch/auth.auth_module
  - arch/portals.portals_module
  - arch/content.content_module
  - arch/assignments.assignments_module
  - arch/gamification.gamification_module
  - arch/audit.audit_module
  - arch/storage.storage_module
  - arch/agent_actions.agent_actions_module
  - arch/agent_context.agent_context_module
failure_if_skipped: false

content:
  modules:
    - file: "arch/auth.md"
      summary: "profiles + Supabase Auth identity, session rules, email verification."
    - file: "arch/portals.md"
      summary: "portals, portal_members, roles/permissions, visibility, join modes, class codes, ownership."
    - file: "arch/content.md"
      summary: "announcements, resources, media_items — publishing, ordering, allowlisted embeds."
    - file: "arch/assignments.md"
      summary: "assignments, attachments, submissions, versions, files, feedback, review state machine."
    - file: "arch/gamification.md"
      summary: "xp_events ledger, level curve, badges, user_badges, leaderboard aggregation."
    - file: "arch/audit.md"
      summary: "audit_logs + in-app notifications."
    - file: "arch/storage.md"
      summary: "storage buckets, path scheme, signed URLs, file validation."
    - file: "arch/agent_actions.md"
      summary: "P16: course agent proposes classroom changes; signed single-use proposals; teacher approves; executes through existing actions."
    - file: "arch/agent_context.md"
      summary: "P16: what the model is sent per step; byte-stable role prefix for provider caching; server context block; compact results; token budgets."
  conventions:
    ids: "uuid primary keys; created_at/updated_at timestamptz defaults."
    tenancy: "every portal-owned table carries portal_id; RLS on all exposed tables."
    naming: "snake_case tables/columns; enums as Postgres enum types or check constraints."
@end
```
