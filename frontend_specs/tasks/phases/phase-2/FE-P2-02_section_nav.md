```slc
@block TASK FE-P2-02
priority: high
intent: "Sticky section navigator for desktop and mobile"
scope: phase-2
estimate: 45
depends_on: [arch/app_shell.app_shell_module, arch/portal_dashboard.portal_dashboard_module]

content:
  steps:
    - "Build sticky navigator (Home, Announcements, Assignments, Resources, Media, Leaderboard) with icon + label."
    - "Mobile: compact horizontal scroller or bottom nav that never hides important content."
    - "Selecting a section smoothly scrolls/filters the one-page view; sync active state on scroll."
acceptance_criteria:
  - "Keyboard-navigable with visible focus and correct ARIA current state."
  - "No horizontal page overflow on small screens."
  - "Active section stays in sync while scrolling."
@end
```
