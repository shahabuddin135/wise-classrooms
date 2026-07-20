```slc
@block TASK FE-P4-01
priority: critical
intent: "Assignment list with filters, search, and status cards"
scope: phase-4
estimate: 45
depends_on: [contract/assignments_api.assignments_api, arch/assignments_ui.assignments_ui_module]

content:
  steps:
    - "Render ASGN-01 list with filter tabs (active/completed/needs changes/closed) + search."
    - "Each card shows my_submission_status via StatusPill (Not started/Submitted/Under review/Approved/Needs changes/Late/Closed)."
    - "Empty state with admin CTA."
acceptance_criteria:
  - "Status uses color + icon + text (never color alone)."
  - "Filters/search reflect only permitted (published) assignments for non-admins."
  - "Cards are scannable and mobile-friendly."
@end
```
