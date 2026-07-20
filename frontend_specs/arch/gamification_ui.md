# Frontend ARCH — Gamification UI Module (WARM)

```slc
@block ARCH gamification_ui_module
priority: high
intent: "XP, levels, progress, badges, leaderboard, and restrained celebrations"
scope: file
depends_on: [contract/gamification_api.gamification_api, arch/shared_ui.shared_ui_module]

content:
  progress:
    - "Header + profile show current level, current XP, XP needed for next, progress bar (GAME-01)."
    - "'What is this?' explainers for XP, badges, leaderboard."
  badges:
    - "GAME-02 badge shelf; locked vs unlocked; description + how to earn."
    - "Badge unlock modal on new award."
  leaderboard:
    - "GAME-03 weekly/all-time toggle; top 3 highlight; my position; level + badge count; names per portal name mode; never emails."
  celebrations:
    - "XP count animation, level-up animation, progress-bar movement, small confetti for meaningful achievements only."
    - "Respect prefers-reduced-motion (replace motion with static affirmations)."
    - "No constant/distracting animation during classroom tasks."
  a11y:
    - "Announce XP gained, level up, badge unlocked via live regions."
  boundaries:
    - "All values read-only from server; no client XP mutation UI exists."
    - "No shaming/streak-pressure patterns; celebrations are positive-only."
@end
```
