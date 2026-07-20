```slc
@block TASK BE-P3-03
priority: medium
intent: "Media: migration, CRUD, allowlisted embeds, reorder"
scope: phase-3
estimate: 45
depends_on: [contract/media_api.media_api, arch/content.content_module, arch/storage.storage_module]

content:
  steps:
    - "Create media_items table + indexes (portal_id, sort_order)."
    - "Implement MEDIA-01..06 (list, create, update, publish, reorder, delete)."
    - "For media_type='embed', validate source_url against allowlist, parse canonical video id, store canonical only; reject raw iframe HTML."
    - "Uploaded images/videos use generated keys in public_assets."
acceptance_criteria:
  - "Non-allowlisted embed URL returns 422 embed_not_allowlisted."
  - "No user-supplied iframe HTML is ever stored or rendered."
  - "Media gallery lists only published items for non-admins."
@end
```
