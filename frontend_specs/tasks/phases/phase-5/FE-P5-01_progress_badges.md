```slc
@block TASK FE-P5-01
priority: high
intent: "Progress/level UI and badge shelf"
scope: phase-5
estimate: 45
depends_on: [contract/gamification_api.gamification_api, arch/gamification_ui.gamification_ui_module]

content:
  steps:
    - "Render GAME-01 progress: current level, XP, XP-for-next, progress bar in header + profile."
    - "Render GAME-02/04 badge shelf (locked vs unlocked) with 'how to earn' + 'What is this?' explainers."
acceptance_criteria:
  - "All values are read-only from the server; no XP-mutation control exists."
  - "Explainers make XP/badges/leaderboard understandable to a child."
  - "Progress bar reflects server totals accurately."
@end
```
