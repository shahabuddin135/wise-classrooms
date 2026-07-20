```slc
@block TASK FE-P7-01
priority: high
intent: "Onboarding, tooltips, and empty-state guidance"
scope: phase-7
estimate: 60
depends_on: [arch/shared_ui.shared_ui_module, CONTEXT.context]

content:
  steps:
    - "Build first-time owner setup checklist + first-time student welcome guide."
    - "Add contextual tooltips (touch + keyboard accessible), field descriptions, and 'What is this?' explainers for XP/badges/leaderboard."
    - "Add an optional guided tour that can be skipped and reopened; ensure every section has helpful empty-state guidance."
acceptance_criteria:
  - "Tooltips work on touch devices and via keyboard."
  - "The guided tour is skippable and reopenable."
  - "Example copy uses plain language (e.g. 'Pinned announcements stay at the top.')."
@end
```
