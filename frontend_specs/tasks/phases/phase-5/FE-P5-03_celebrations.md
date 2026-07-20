```slc
@block TASK FE-P5-03
priority: medium
intent: "Celebrations, reduced-motion, and live-region announcements"
scope: phase-5
estimate: 30
depends_on: [arch/gamification_ui.gamification_ui_module, arch/shared_ui.shared_ui_module]

content:
  steps:
    - "Implement restrained celebrations: XP count animation, level-up, progress-bar movement, small confetti for meaningful achievements only."
    - "Announce XP gained, level up, and badge unlocked via ARIA live regions."
    - "Under prefers-reduced-motion, replace animation with static affirmations."
acceptance_criteria:
  - "No constant/distracting animation during classroom tasks."
  - "Reduced-motion fully disables non-essential motion."
  - "Celebrations are positive-only (no shaming/streak pressure)."
@end
```
