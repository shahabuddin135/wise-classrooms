# Frontend CONTRACT — Media API Consumption (WARM)

```slc
@block CONTRACT media_api
priority: medium
intent: "How the frontend consumes the Media API"
scope: file
depends_on: [arch/portal_dashboard.portal_dashboard_module, arch/admin_ui.admin_ui_module]

content:
  mirror_of: "backend_specs/contract/media_api.media_api"
  consume:
    - id: MEDIA-01
      screen: "media gallery"
      note: "responsive grid; accessible viewer; lazy-load; embeds render only from stored canonical (allowlisted) source — never raw iframe."
    - id: [MEDIA-02, MEDIA-03]
      screen: "edit mode media form"
      note: "type selector (image/video/embed); embed URL validated + previewed; on 422 embed_not_allowlisted show guidance."
    - id: MEDIA-04
      note: "publish toggle."
    - id: MEDIA-05
      note: "reorder with keyboard alternative."
    - id: MEDIA-06
      note: "delete with confirm."
  empty_state: "'No media yet' with admin CTA."
@end
```
