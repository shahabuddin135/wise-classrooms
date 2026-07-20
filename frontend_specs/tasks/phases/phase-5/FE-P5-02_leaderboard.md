```slc
@block TASK FE-P5-02
priority: high
intent: "Leaderboard with privacy and name mode"
scope: phase-5
estimate: 45
depends_on: [contract/gamification_api.gamification_api, arch/gamification_ui.gamification_ui_module]

content:
  steps:
    - "Render GAME-03 leaderboard: weekly/all-time toggle, top 3 highlight, my position, level + badge count."
    - "Honor leaderboard_visibility (hide on 403) and name mode (full/first_initial/nickname)."
    - "Compact, readable layout on mobile."
acceptance_criteria:
  - "Email addresses never appear."
  - "Hidden leaderboard is not shown to unauthorized users."
  - "Names render per the portal's configured mode."
@end
```
