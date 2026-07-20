```slc
@block PHASE fe_phase_2_summary
priority: high
intent: "Portal Shell & Dashboard — overview and task order (progress tracked in task_index)"
scope: phase-2
depends_on: none

content:
  name: "Portal Shell & Dashboard"
  description: "Header (brand hierarchy), section nav, dashboard RSC + visibility, create/join"
  total_tasks: 5
  estimate: 240
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - FE-P2-01_portal_header
    - FE-P2-02_section_nav
    - FE-P2-03_portal_page
    - FE-P2-04_create_portal
    - FE-P2-05_join_flow
@end
```
