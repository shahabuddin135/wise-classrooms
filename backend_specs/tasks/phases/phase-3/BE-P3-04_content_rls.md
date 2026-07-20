```slc
@block TASK BE-P3-04
priority: high
intent: "RLS for announcements, resources, media"
scope: phase-3
estimate: 45
depends_on: [arch/content.content_module, arch/portals.portals_module, SECURITY.security]

content:
  steps:
    - "SELECT policies: published rows follow portal visibility; drafts/archived only to admin/owner."
    - "INSERT/UPDATE/DELETE policies: admin/owner of the portal only."
    - "Ensure portal_id scoping so content is not reachable via another portal's IDs."
acceptance_criteria:
  - "Viewer cannot read drafts/archived content."
  - "Student of portal A cannot mutate portal B content."
  - "RLS tests (P7) cover published/draft/archived branches."
@end
```
