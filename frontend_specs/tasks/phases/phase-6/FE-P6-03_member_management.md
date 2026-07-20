```slc
@block TASK FE-P6-03
priority: medium
intent: "Member management UI"
scope: phase-6
estimate: 45
depends_on: [contract/members_api.members_api, arch/admin_ui.admin_ui_module]

content:
  steps:
    - "Build member list (MEMBER-05) showing display_name + role + status (no emails)."
    - "Role change (MEMBER-06, owner-gated), suspend/reactivate (MEMBER-07) with confirmations."
    - "Invitations (MEMBER-03) + class code display/regenerate (MEMBER-02)."
acceptance_criteria:
  - "Owner role controls are disabled where 409 would occur (cannot change/suspend owner)."
  - "Admin-role invite offered only to owners."
  - "No email addresses are displayed anywhere."
@end
```
