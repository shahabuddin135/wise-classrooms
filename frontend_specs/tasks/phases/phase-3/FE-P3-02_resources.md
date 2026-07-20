```slc
@block TASK FE-P3-02
priority: high
intent: "Resources section"
scope: phase-3
estimate: 45
depends_on: [contract/resources_api.resources_api, arch/portal_dashboard.portal_dashboard_module]

content:
  steps:
    - "Render RES-01 list with category filters, search, and a featured row."
    - "External links use SafeExternalLink ('leaves the portal'); stored files open via signed/public URL (RES-07)."
    - "Empty state with admin CTA."
acceptance_criteria:
  - "External links open safely (noopener, no open redirect) and are clearly marked."
  - "Member-only files are not downloadable by viewers."
  - "Filters + search operate only on permitted data."
@end
```
