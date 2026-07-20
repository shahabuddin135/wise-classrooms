```slc
@block TASK BE-P2-03
priority: high
intent: "Update portal presentation and owner-only settings"
scope: phase-2
estimate: 30
depends_on: [contract/portals_api.portals_api, arch/portals.portals_module]

content:
  steps:
    - "Implement PORTAL-05 presentation update (admin/owner): name, description, icon, cover, accent."
    - "Implement PORTAL-06 owner-only settings: visibility, join_mode, leaderboard_visibility, leaderboard_name_mode."
    - "Guard owner-only fields against admins unless explicitly granted; audit portal.settings_changed."
acceptance_criteria:
  - "Admins cannot change owner-only security settings by default (403)."
  - "Mass-assignment blocked: only whitelisted fields are updatable."
  - "Cover upload uses generated key in public_assets."
@end
```
