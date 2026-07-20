```slc
@block TASK FE-P2-01
priority: critical
intent: "Portal header with brand hierarchy and Share"
scope: phase-2
estimate: 45
depends_on: [contract/portals_api.portals_api, arch/portal_dashboard.portal_dashboard_module]

content:
  steps:
    - "Render small Wise Portals brand + large dominant portal name + icon + description + membership state."
    - "Add Join button (when relevant), Share button, student XP/level (when signed in), Manage/Edit (admins/owner)."
acceptance_criteria:
  - "Portal name is the most prominent element; brand never competes."
  - "Share produces the correct public/unlisted link with copy affordance."
  - "Header adapts cleanly to mobile without overflow."
@end
```
