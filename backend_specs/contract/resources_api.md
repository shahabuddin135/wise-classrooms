# Backend CONTRACT — Resources API (WARM)

```slc
@block CONTRACT resources_api
priority: high
intent: "Resource CRUD, publish, feature, reorder"
scope: file
depends_on: [arch/content.content_module, arch/storage.storage_module, SECURITY.security]

content:
  endpoints:
    - id: RES-01
      op: "List resources"
      method: "GET /api/portals/:id/resources"
      auth: "optional (published only for non-admin)"
      request: "query: { category?, featured?, q? }"
      response: "200 { resources: [...] }  # sort_order asc then created_at"

    - id: RES-02
      op: "Create resource"
      method: "POST /api/portals/:id/resources"
      auth: "session + admin/owner"
      request: "{ title, description?, resource_type, url? | file_upload?, thumbnail_upload?, category?, is_featured?, status?, sort_order? }"
      response: "201 { resource }"
      errors: [422 VALIDATION_ERROR, 403 FORBIDDEN]
      notes: "External URLs flagged so UI can warn 'leaves the portal'; open-redirect safe."

    - id: RES-03
      op: "Update resource"
      method: "PATCH /api/portals/:id/resources/:resId"
      auth: "session + admin/owner"
      request: "{ ...editable fields }"
      response: "200 { resource }"

    - id: RES-04
      op: "Publish / feature"
      method: "POST /api/portals/:id/resources/:resId/publish | /feature"
      auth: "session + admin/owner"
      request: "{ publish?: bool, featured?: bool }"
      response: "200 { resource }"
      side_effects: "publish audits content.published."

    - id: RES-05
      op: "Reorder resources"
      method: "POST /api/portals/:id/resources/reorder"
      auth: "session + admin/owner"
      request: "{ ordered_ids: [uuid] }"
      response: "200 { ok: true }"

    - id: RES-06
      op: "Delete resource"
      method: "DELETE /api/portals/:id/resources/:resId"
      auth: "session + admin/owner"
      response: "200 { ok: true }"
      side_effects: "audit content.deleted; stored file removed if owned."

    - id: RES-07
      op: "Get signed download for stored resource file"
      method: "GET /api/portals/:id/resources/:resId/url"
      auth: "per visibility (public resources public; member-only otherwise)"
      response: "200 { signed_url | public_url, expires_at? }"
@end
```
