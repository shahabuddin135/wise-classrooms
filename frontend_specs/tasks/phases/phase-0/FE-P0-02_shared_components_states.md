```slc
@block TASK FE-P0-02
priority: critical
intent: "Shared components and all UI states"
scope: phase-0
estimate: 60
depends_on: [arch/shared_ui.shared_ui_module]

content:
  steps:
    - "Build core components: button, card, dialog/sheet, form fields, tabs, toast, avatar, chip, skeleton."
    - "Build StatusPill (color+icon+text), SafeExternalLink (noopener, redirect-safe, 'leaves the portal'), SanitizedMarkdown (no raw HTML)."
    - "Build state components: loading skeletons, empty states, error, not-found, unauthorized, server-error, offline/retry."
acceptance_criteria:
  - "StatusPill never communicates status by color alone."
  - "SanitizedMarkdown strips/escapes executable HTML."
  - "Each state component is reusable and documented in a component gallery."
@end
```
