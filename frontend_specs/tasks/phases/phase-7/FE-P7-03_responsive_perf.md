```slc
@block TASK FE-P7-03
priority: high
intent: "Responsive and performance polish"
scope: phase-7
estimate: 45
depends_on: [arch/app_shell.app_shell_module, CONSTRAINTS.constraints]

content:
  steps:
    - "Verify layouts at widths from small phones to wide desktop: touch targets, single-column mobile, sticky nav, no horizontal overflow, bottom sheets for forms."
    - "Performance: lazy-load heavy media, optimize images, avoid layout shift, paginate/progressively load long lists, minimize client components."
    - "Validate acceptable behavior on low-end Android; provide retry for failed uploads/mutations."
acceptance_criteria:
  - "No horizontal page overflow at any tested width."
  - "Long lists paginate/progressively load; media lazy-loads."
  - "Core flows remain usable on a low-end device profile."
@end
```
