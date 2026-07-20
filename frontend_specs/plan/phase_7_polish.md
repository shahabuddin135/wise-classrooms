# Frontend PLAN — Phase 7: Onboarding, Accessibility, Polish, Tests (WARM)

```slc
@block PLAN phase_7
priority: high
intent: "Onboarding, accessibility, responsive/performance polish, tests"
scope: phase
depends_on: [plan/phase_6_admin.phase_6, arch/shared_ui.shared_ui_module, CONSTRAINTS.constraints]

content:
  goal: "The classroom experience is teachable, accessible, fast, and tested."
  milestones:
    - "M7.1 onboarding: owner checklist, student welcome, guided tour (skippable/reopenable), tooltips, empty-state guidance — task FE-P7-01"
    - "M7.2 accessibility pass to WCAG 2.2 AA (keyboard, focus, labels, dialogs, live regions, captions) — task FE-P7-02"
    - "M7.3 responsive + performance polish (mobile targets, sticky nav, no overflow, lazy media, no layout shift, low-end Android) — task FE-P7-03"
    - "M7.4 component + a11y tests + E2E viewer/student flow — task FE-P7-04"
  exit_criteria:
    - "Tooltips work on touch + keyboard; tour can be skipped/reopened."
    - "No horizontal page overflow at any tested width; reduced-motion respected."
    - "E2E: viewer opens public portal but cannot submit; student can."
@end
```
