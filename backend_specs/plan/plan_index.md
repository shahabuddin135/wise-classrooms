# Backend PLAN — Index (HOT)

> Phased delivery plan for the backend. Milestones only; atomic work lives in
> tasks. Load a phase file when planning that phase.

```slc
@block INDEX plan_index
priority: high
intent: "Backend delivery phases"
scope: file
depends_on: none

read_order:
  - plan/phase_0_foundations.phase_0
  - plan/phase_1_auth.phase_1
  - plan/phase_2_portals.phase_2
  - plan/phase_3_content.phase_3
  - plan/phase_4_assignments.phase_4
  - plan/phase_5_gamification.phase_5
  - plan/phase_6_admin_audit.phase_6
  - plan/phase_7_hardening.phase_7
  - plan/release_2_roadmap.release_2_roadmap
  - plan/phase_16_agent_tools.phase_16
failure_if_skipped: false

content:
  phases:
    - id: P0
      file: "plan/phase_0_foundations.md"
      summary: "Project scaffolding, Supabase project, env, base migrations, RLS baseline, shared Zod + permission helpers."
    - id: P1
      file: "plan/phase_1_auth.md"
      summary: "Auth flows, profiles, verification, reset, reauth."
    - id: P2
      file: "plan/phase_2_portals.md"
      summary: "Portals CRUD, membership, roles, join, invitations, transfer, delete lifecycle."
    - id: P3
      file: "plan/phase_3_content.md"
      summary: "Announcements, resources, media with publishing + allowlisted embeds."
    - id: P4
      file: "plan/phase_4_assignments.md"
      summary: "Assignments, submissions, versions, private files, review state machine."
    - id: P5
      file: "plan/phase_5_gamification.md"
      summary: "XP ledger, levels, badges, leaderboard, idempotent awards."
    - id: P6
      file: "plan/phase_6_admin_audit.md"
      summary: "Audit logs, notifications, export, account deletion."
    - id: P7
      file: "plan/phase_7_hardening.md"
      summary: "Rate limiting, security review, seed data, tests, docs."
    - id: P8-P14
      file: "plan/release_2_roadmap.md"
      summary: "Release 2: class containers, speed + caching, secure submissions, smart scheduler, search, catalogue, course assistant."
    - id: P16
      file: "plan/phase_16_agent_tools.md"
      summary: "Agent classroom tools: teacher-approved create/change/move/cancel/remove through the course agent."
  sequencing: "P0 first. P1→P2 gate everything else (identity + tenancy). P3/P4 depend on P2. P5 depends on P4. P6 spans P2-P5. P7 closes R1. R2: P8 -> P9, then P10/P11/P12 in parallel, P12 -> P13 -> P14 (graph in release_2_roadmap.md). P16 depends on P14 (the assistant) and P11 (series)."
@end
```
