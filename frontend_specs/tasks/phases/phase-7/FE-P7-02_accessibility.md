```slc
@block TASK FE-P7-02
priority: high
intent: "Accessibility pass to WCAG 2.2 AA"
scope: phase-7
estimate: 60
depends_on: [arch/shared_ui.shared_ui_module, CONSTRAINTS.limits]

content:
  steps:
    - "Audit semantic HTML, keyboard navigation, visible focus, labels/descriptions, accessible dialogs."
    - "Verify screen-reader announcements for submission + reward events, image alt text, media captions/descriptions."
    - "Verify contrast with portal accents, reduced-motion support, and no color-only status."
acceptance_criteria:
  - "Automated + manual a11y checks pass at AA on core flows."
  - "All interactive elements are reachable and operable by keyboard."
  - "No status is conveyed by color alone anywhere."
@end
```
