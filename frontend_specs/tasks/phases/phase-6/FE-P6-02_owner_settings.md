```slc
@block TASK FE-P6-02
priority: high
intent: "Owner settings and portal lifecycle UI"
scope: phase-6
estimate: 60
depends_on: [contract/portals_api.portals_api, arch/admin_ui.admin_ui_module, contract/auth_api.auth_api]

content:
  steps:
    - "Build settings: presentation (PORTAL-05) + owner-only visibility/join/leaderboard (PORTAL-06)."
    - "Ownership transfer (PORTAL-07), soft-delete/restore (PORTAL-08/09), purge (PORTAL-10), export (PORTAL-11)."
    - "Gate transfer + purge behind the reauth dialog; purge requires type-to-confirm slug and only on soft-deleted portals."
acceptance_criteria:
  - "Owner-only fields are disabled for admins; server still enforces."
  - "Purge is unavailable until the portal is soft-deleted; slug mismatch blocks it."
  - "Transfer/purge cannot proceed without recent reauth."
@end
```
