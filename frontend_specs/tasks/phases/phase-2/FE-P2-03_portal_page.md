```slc
@block TASK FE-P2-03
priority: critical
intent: "Portal page RSC with visibility gating and Home section"
scope: phase-2
estimate: 60
depends_on: [contract/portals_api.portals_api, arch/portal_dashboard.portal_dashboard_module, SECURITY.security]

content:
  steps:
    - "Server-render /p/[slug] (PORTAL-03); compute membership_state + viewer_permissions."
    - "Gate content: viewers see permitted published; private non-members see access-denied; deleted → not-found."
    - "Build Home section (summary, pinned announcements, progress snapshot for students)."
acceptance_criteria:
  - "No private portal data is fetched/rendered before access is verified (mirror D12)."
  - "403 renders an access request/denied screen; 404 for deleted to non-owners."
  - "Public content is server-rendered for fast first load."
@end
```
