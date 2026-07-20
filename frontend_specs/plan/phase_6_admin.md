# Frontend PLAN — Phase 6: Admin & Owner UI (WARM)

```slc
@block PLAN phase_6
priority: high
intent: "Edit mode, owner settings, members, custom badges/XP, audit + notifications"
scope: phase
depends_on: [plan/phase_3_content.phase_3, plan/phase_5_gamification.phase_5, arch/admin_ui.admin_ui_module]

content:
  goal: "Admins/owners manage everything without a confusing CMS; destructive/high-risk actions are guarded."
  milestones:
    - "M6.1 Edit Mode framework + content editors (ann/asgn/res/media, reorder, autosave) — task FE-P6-01"
    - "M6.2 owner settings + lifecycle (visibility/join/leaderboard, transfer/delete/restore/purge via reauth, export) — task FE-P6-02"
    - "M6.3 member management (list/roles/suspend/invite/code) — task FE-P6-03"
    - "M6.4 custom badges + XP adjust/reversal (GAME-05/06/07) — task FE-P6-04"
    - "M6.5 audit log viewer + notification center (AUDIT-01/02/03) — task FE-P6-05"
  exit_criteria:
    - "Every destructive action confirmed; high-risk actions require reauth."
    - "No emails shown in member/audit views; owner-only controls visibly gated."
@end
```
