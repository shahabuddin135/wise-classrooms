```slc
@block TASK BE-P2-02
priority: critical
intent: "Read portal by slug with visibility gating; list my portals"
scope: phase-2
estimate: 45
depends_on: [contract/portals_api.portals_api, arch/portals.portals_module, SECURITY.security]

content:
  steps:
    - "Implement PORTAL-03 get-by-slug returning public projection + membership_state + viewer_permissions."
    - "Gate private portals to active members (403); 404 deleted portals to non-owners."
    - "Implement PORTAL-04 list my portals with my_role."
acceptance_criteria:
  - "Private portal data is never returned to non-members."
  - "Public/unlisted return only published-safe fields to viewers."
  - "No private portal query executes before access is verified (D12)."
@end
```
