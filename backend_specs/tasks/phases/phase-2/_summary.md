```slc
@block PHASE be_phase_2_summary
priority: high
intent: "Portals & Membership — overview and task order (progress tracked in task_index)"
scope: phase-2
depends_on: none

content:
  name: "Portals & Membership"
  description: "Portal lifecycle, membership, roles, joining, invitations, ownership transfer, RLS"
  total_tasks: 9
  estimate: 405
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P2-01_create_portal
    - BE-P2-02_get_portal_visibility
    - BE-P2-03_update_settings
    - BE-P2-04_join_code
    - BE-P2-05_invitations
    - BE-P2-06_member_management
    - BE-P2-07_ownership_transfer
    - BE-P2-08_delete_lifecycle
    - BE-P2-09_portal_rls
@end
```
