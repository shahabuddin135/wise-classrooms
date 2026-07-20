# Backend CONTRACT — Portals API (WARM)

```slc
@block CONTRACT portals_api
priority: critical
intent: "Portal creation, read, settings, lifecycle, transfer, export"
scope: file
depends_on: [arch/portals.portals_module, SECURITY.security]

content:
  endpoints:
    - id: PORTAL-01
      op: "Create portal"
      method: "POST /api/portals"
      auth: "session (verified email)"
      request: "{ name, slug, description?, icon?, cover_upload?, accent?, visibility, join_mode, generate_code? }"
      response: "201 { portal, class_code? }  # plaintext code returned once, only hash stored"
      errors: [409 slug_taken, 422 VALIDATION_ERROR]
      side_effects: "creates owner membership; audit portal.created."

    - id: PORTAL-02
      op: "Check slug availability"
      method: "GET /api/portals/slug-available?slug=..."
      auth: "session"
      response: "200 { available: bool }"

    - id: PORTAL-03
      op: "Get portal by slug"
      method: "GET /api/portals/:slug"
      auth: "optional (viewer allowed for public/unlisted)"
      response: "200 { portal_public, membership_state, viewer_permissions }"
      errors: [403 private_not_member, 404 NOT_FOUND]
      notes: "Private portal data never returned unless active member; deleted_at rows 404 to non-owners."

    - id: PORTAL-04
      op: "List my portals"
      method: "GET /api/portals/mine"
      auth: "session"
      response: "200 { portals: [{ portal, my_role }] }"

    - id: PORTAL-05
      op: "Update portal presentation"
      method: "PATCH /api/portals/:id"
      auth: "session + admin/owner"
      request: "{ name?, description?, icon?, cover_upload?, accent? }"
      response: "200 { portal }"
      errors: [403 FORBIDDEN, 404 NOT_FOUND]
      side_effects: "audit portal.settings_changed."

    - id: PORTAL-06
      op: "Update portal security/visibility settings"
      method: "PATCH /api/portals/:id/settings"
      auth: "session + owner (owner-only fields)"
      request: "{ visibility?, join_mode?, leaderboard_visibility?, leaderboard_name_mode? }"
      response: "200 { portal }"
      errors: [403 FORBIDDEN]
      notes: "Admins may change owner-only settings only if explicitly granted."

    - id: PORTAL-07
      op: "Transfer ownership"
      method: "POST /api/portals/:id/transfer"
      auth: "session + owner + recent reauth (AUTH-08)"
      request: "{ new_owner_user_id }"
      response: "200 { portal }"
      errors: [403 FORBIDDEN, 409 target_not_active_member, 401 REAUTH_REQUIRED]
      side_effects: "atomic demote old owner→admin, promote target→owner; audit ownership.transferred."

    - id: PORTAL-08
      op: "Soft-delete portal"
      method: "POST /api/portals/:id/delete"
      auth: "session + owner"
      request: "{ confirm: true }"
      response: "200 { deleted_at }"
      errors: [403 FORBIDDEN]
      side_effects: "audit portal.deleted."

    - id: PORTAL-09
      op: "Restore portal"
      method: "POST /api/portals/:id/restore"
      auth: "session + owner"
      response: "200 { portal }"
      side_effects: "audit portal.restored."

    - id: PORTAL-10
      op: "Permanently purge portal"
      method: "DELETE /api/portals/:id"
      auth: "session + owner + recent reauth"
      request: "{ confirm_slug: string }"
      response: "200 { purged: true }"
      errors: [401 REAUTH_REQUIRED, 409 not_soft_deleted, 422 slug_mismatch]
      notes: "Only permitted on an already soft-deleted portal (two-step destructive flow)."

    - id: PORTAL-11
      op: "Export portal data"
      method: "GET /api/portals/:id/export"
      auth: "session + owner"
      response: "200 { export_bundle }  # JSON, no secrets/internal paths"
@end
```
