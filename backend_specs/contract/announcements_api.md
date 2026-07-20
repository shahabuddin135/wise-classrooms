# Backend CONTRACT — Announcements API (WARM)

```slc
@block CONTRACT announcements_api
priority: high
intent: "Announcement CRUD, publish, pin, archive"
scope: file
depends_on: [arch/content.content_module, arch/portals.portals_module, SECURITY.security]

content:
  endpoints:
    - id: ANN-01
      op: "List announcements"
      method: "GET /api/portals/:id/announcements"
      auth: "optional (viewers get published only)"
      request: "query: { status?, include_archived? }  # non-admin forced to published"
      response: "200 { announcements: [...] }  # pinned first, then publish_at desc"
      notes: "Scheduled items visible once publish_at <= now."

    - id: ANN-02
      op: "Get announcement"
      method: "GET /api/portals/:id/announcements/:annId"
      auth: "optional (published) / admin (drafts)"
      response: "200 { announcement }"
      errors: [404 NOT_FOUND, 403 draft_forbidden]

    - id: ANN-03
      op: "Create announcement"
      method: "POST /api/portals/:id/announcements"
      auth: "session + admin/owner"
      request: "{ title, body, importance?, is_pinned?, status?, publish_at?, related_link?, attachment_upload? }"
      response: "201 { announcement }"
      errors: [403 FORBIDDEN, 422 VALIDATION_ERROR]
      notes: "body sanitized to restricted markdown; created_by = caller."

    - id: ANN-04
      op: "Update announcement"
      method: "PATCH /api/portals/:id/announcements/:annId"
      auth: "session + admin/owner"
      request: "{ title?, body?, importance?, is_pinned?, publish_at?, related_link? }"
      response: "200 { announcement }"
      side_effects: "updated_by = caller."

    - id: ANN-05
      op: "Publish / unpublish"
      method: "POST /api/portals/:id/announcements/:annId/publish"
      auth: "session + admin/owner"
      request: "{ publish: bool }"
      response: "200 { announcement }"
      side_effects: "audit content.published."

    - id: ANN-06
      op: "Pin / unpin"
      method: "POST /api/portals/:id/announcements/:annId/pin"
      auth: "session + admin/owner"
      request: "{ pinned: bool }"
      response: "200 { announcement }"

    - id: ANN-07
      op: "Archive"
      method: "POST /api/portals/:id/announcements/:annId/archive"
      auth: "session + admin/owner"
      response: "200 { announcement }"

    - id: ANN-08
      op: "Delete announcement"
      method: "DELETE /api/portals/:id/announcements/:annId"
      auth: "session + admin/owner"
      response: "200 { ok: true }"
      side_effects: "audit content.deleted."
@end
```
