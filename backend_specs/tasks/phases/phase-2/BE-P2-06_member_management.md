```slc
@block TASK BE-P2-06
priority: high
intent: "Member list, role change, suspend/reactivate, leave, nickname"
scope: phase-2
estimate: 45
depends_on: [contract/members_api.members_api, arch/portals.portals_module]

content:
  steps:
    - "Implement MEMBER-05 list members (no emails), MEMBER-06 role change (owner-gated), MEMBER-07 suspend/reactivate."
    - "Implement MEMBER-08 leave (block owner without transfer; honor leave restriction) and MEMBER-09 nickname set."
    - "Audit admin.added / admin.removed on role changes."
acceptance_criteria:
  - "Owner role cannot be changed/suspended via these endpoints (409)."
  - "Admins can manage students only, not other admins/owner."
  - "Member list never exposes email addresses."
@end
```
