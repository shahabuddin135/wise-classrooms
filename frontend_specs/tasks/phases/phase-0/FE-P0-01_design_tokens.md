```slc
@block TASK FE-P0-01
priority: critical
intent: "Design tokens, light theme, portal accent, contrast, reduced-motion"
scope: phase-0
estimate: 45
depends_on: [arch/shared_ui.shared_ui_module, CONSTRAINTS.constraints]

content:
  steps:
    - "Define design tokens: color scale, spacing, radii, typography (large readable), elevation."
    - "Wire per-portal accent via CSS variables with an accessible-contrast guard."
    - "Establish global reduced-motion baseline and focus-visible styles."
    - "Configure shadcn/ui theme to the token set."
acceptance_criteria:
  - "Accent color changes cascade without breaking AA contrast."
  - "prefers-reduced-motion disables non-essential animation globally."
  - "Typography + spacing scale reads clean on mobile and desktop."
@end
```
