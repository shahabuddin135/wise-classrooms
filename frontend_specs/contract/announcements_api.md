# Frontend CONTRACT — Announcements API Consumption (WARM)

```slc
@block CONTRACT announcements_api
priority: high
intent: "How the frontend consumes the Announcements API"
scope: file
depends_on: [arch/portal_dashboard.portal_dashboard_module, arch/admin_ui.admin_ui_module]

content:
  mirror_of: "backend_specs/contract/announcements_api.announcements_api"
  consume:
    - id: ANN-01
      screen: "announcements section"
      note: "pinned first then newest; importance rendered as calm badge (normal/important/urgent)."
    - id: ANN-02
      note: "announcement detail; drafts only visible in admin/edit mode."
    - id: [ANN-03, ANN-04]
      screen: "edit mode form"
      note: "body via SanitizedMarkdown editor; schedule via publish_at; validation inline."
    - id: [ANN-05, ANN-06, ANN-07, ANN-08]
      note: "publish/pin/archive/delete actions with confirmations; delete is destructive → confirm."
  empty_state: "'No announcements yet' with admin CTA to post the first one."
@end
```
