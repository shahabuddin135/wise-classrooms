# Frontend CONTRACT — Resources API Consumption (WARM)

```slc
@block CONTRACT resources_api
priority: high
intent: "How the frontend consumes the Resources API"
scope: file
depends_on: [arch/portal_dashboard.portal_dashboard_module, arch/admin_ui.admin_ui_module]

content:
  mirror_of: "backend_specs/contract/resources_api.resources_api"
  consume:
    - id: RES-01
      screen: "resources section"
      note: "category filters + search + featured row; external links use SafeExternalLink ('leaves the portal')."
    - id: [RES-02, RES-03]
      screen: "edit mode resource form"
      note: "type selector; url XOR file upload; thumbnail; validation inline."
    - id: RES-04
      note: "publish + feature toggles."
    - id: RES-05
      note: "drag-and-drop reorder with keyboard alternative; persist ordered_ids."
    - id: RES-06
      note: "delete with confirm."
    - id: RES-07
      note: "stored files opened via signed/public URL per visibility."
  empty_state: "'No resources yet' with admin CTA."
@end
```
