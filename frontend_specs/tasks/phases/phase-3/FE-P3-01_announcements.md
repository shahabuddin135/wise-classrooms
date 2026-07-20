```slc
@block TASK FE-P3-01
priority: high
intent: "Announcements section"
scope: phase-3
estimate: 45
depends_on: [contract/announcements_api.announcements_api, arch/portal_dashboard.portal_dashboard_module]

content:
  steps:
    - "Render ANN-01 list: pinned first then newest; importance as calm badges (normal/important/urgent)."
    - "Announcement detail (ANN-02) with sanitized body + optional link/attachment."
    - "Empty state with admin CTA."
acceptance_criteria:
  - "Urgent items are clear but not alarming; pinned sort above others."
  - "Non-admins never see drafts/archived."
  - "Body renders via SanitizedMarkdown (no raw HTML)."
@end
```
