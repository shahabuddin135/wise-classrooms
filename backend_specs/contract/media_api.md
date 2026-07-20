# Backend CONTRACT — Media API (WARM)

```slc
@block CONTRACT media_api
priority: medium
intent: "Media CRUD, allowlisted embed validation, upload, reorder"
scope: file
depends_on: [arch/content.content_module, arch/storage.storage_module, SECURITY.security]

content:
  endpoints:
    - id: MEDIA-01
      op: "List media"
      method: "GET /api/portals/:id/media"
      auth: "optional (published only for non-admin)"
      request: "query: { category?, type? }"
      response: "200 { media: [...] }  # sort_order asc"

    - id: MEDIA-02
      op: "Create media item"
      method: "POST /api/portals/:id/media"
      auth: "session + admin/owner"
      request: "{ title, caption?, media_type, source_url? | image_upload? | video_upload?, thumbnail_upload?, category?, status?, sort_order? }"
      response: "201 { media }"
      errors: [422 embed_not_allowlisted, 422 VALIDATION_ERROR, 403 FORBIDDEN]
      notes: "For media_type='embed', validate source_url against allowlist (youtube/youtu.be etc.), parse to canonical video id, store canonical only. Never accept raw iframe HTML."

    - id: MEDIA-03
      op: "Update media item"
      method: "PATCH /api/portals/:id/media/:mediaId"
      auth: "session + admin/owner"
      request: "{ ...editable fields }"
      response: "200 { media }"

    - id: MEDIA-04
      op: "Publish media"
      method: "POST /api/portals/:id/media/:mediaId/publish"
      auth: "session + admin/owner"
      request: "{ publish: bool }"
      response: "200 { media }"

    - id: MEDIA-05
      op: "Reorder media"
      method: "POST /api/portals/:id/media/reorder"
      auth: "session + admin/owner"
      request: "{ ordered_ids: [uuid] }"
      response: "200 { ok: true }"

    - id: MEDIA-06
      op: "Delete media"
      method: "DELETE /api/portals/:id/media/:mediaId"
      auth: "session + admin/owner"
      response: "200 { ok: true }"
      side_effects: "audit content.deleted."
@end
```
