# Frontend PLAN — Index (HOT)

```slc
@block INDEX plan_index
priority: high
intent: "Frontend delivery phases (derived from backend contract readiness)"
scope: file
depends_on: none

read_order:
  - plan/phase_0_foundations.phase_0
  - plan/phase_1_auth.phase_1
  - plan/phase_2_portal_shell.phase_2
  - plan/phase_3_content.phase_3
  - plan/phase_4_assignments.phase_4
  - plan/phase_5_gamification.phase_5
  - plan/phase_6_admin.phase_6
  - plan/phase_7_polish.phase_7
failure_if_skipped: false

content:
  phases:
    - { id: FP0, file: "plan/phase_0_foundations.md", summary: "Design system, shared UI + states, app shell/routing, API client + error mapping." }
    - { id: FP1, file: "plan/phase_1_auth.md", summary: "Auth screens + session guards + reauth dialog." }
    - { id: FP2, file: "plan/phase_2_portal_shell.md", summary: "Portal header (brand hierarchy), section nav, dashboard RSC + visibility, create/join." }
    - { id: FP3, file: "plan/phase_3_content.md", summary: "Announcements, resources, media sections." }
    - { id: FP4, file: "plan/phase_4_assignments.md", summary: "Assignment views, submission + upload, history, admin review." }
    - { id: FP5, file: "plan/phase_5_gamification.md", summary: "Progress/level, badges, leaderboard, celebrations." }
    - { id: FP6, file: "plan/phase_6_admin.md", summary: "Edit mode, owner settings, members, custom badges/XP, audit + notifications." }
    - { id: FP7, file: "plan/phase_7_polish.md", summary: "Onboarding, accessibility, responsive/performance polish, tests." }
  sequencing: "FP0 first; FP1 gates protected flows; FP2 gates content/assignments UI; each FE phase consumes the matching backend contract (must exist first)."
@end
```
