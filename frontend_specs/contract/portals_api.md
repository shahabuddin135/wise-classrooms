# Frontend CONTRACT — Portals API Consumption (WARM)

```slc
@block CONTRACT portals_api
priority: critical
intent: "How the frontend consumes the Portals API"
scope: file
depends_on: [arch/app_shell.app_shell_module, arch/admin_ui.admin_ui_module]

content:
  mirror_of: "backend_specs/contract/portals_api.portals_api"
  consume:
    - id: PORTAL-01
      screen: "/portals/new"
      request: "portal fields + optional generate_code; show returned class_code once with copy affordance."
      errors: "409 slug_taken → inline; 422 → field errors."
    - id: PORTAL-02
      note: "debounced slug availability check as the user types."
    - id: PORTAL-03
      screen: "/p/[slug] (RSC)"
      response: "render header + permitted sections by membership_state/viewer_permissions."
      errors: "403 private_not_member → access request/denied screen; 404 → not-found."
    - id: PORTAL-04
      screen: "portal picker / dashboard list"
    - id: [PORTAL-05, PORTAL-06]
      screen: "settings"
      note: "owner-only fields disabled for admins; server still enforces."
    - id: PORTAL-07
      screen: "settings → transfer"
      note: "requires reauth dialog (AUTH-08); confirm target member."
      errors: "401 REAUTH_REQUIRED → reauth; 409 target_not_active_member → message."
    - id: [PORTAL-08, PORTAL-09]
      note: "soft-delete with confirmation; restore from a deleted state banner."
    - id: PORTAL-10
      note: "purge behind reauth + type-to-confirm slug; only offered on already soft-deleted portals."
      errors: "409 not_soft_deleted; 422 slug_mismatch."
    - id: PORTAL-11
      note: "export downloads JSON bundle."
@end
```
