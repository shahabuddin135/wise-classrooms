# Frontend PLAN — Phase 5: Gamification UI (WARM)

```slc
@block PLAN phase_5
priority: high
intent: "Progress, badges, leaderboard, celebrations"
scope: phase
depends_on: [plan/phase_4_assignments.phase_4, arch/gamification_ui.gamification_ui_module, contract/gamification_api.gamification_api]

content:
  goal: "Students see motivating, non-manipulative progress, badges, leaderboard, and restrained celebrations."
  milestones:
    - "M5.1 progress/level UI + badge shelf + explainers (GAME-01/02/04) — task FE-P5-01"
    - "M5.2 leaderboard weekly/all-time with privacy + name mode (GAME-03) — task FE-P5-02"
    - "M5.3 celebrations (XP/level/badge, confetti) + reduced-motion + live-region announcements — task FE-P5-03"
  exit_criteria:
    - "All values read-only from server; no XP-mutation UI."
    - "Reduced-motion replaces animation with static affirmations; no email on leaderboard."
@end
```
