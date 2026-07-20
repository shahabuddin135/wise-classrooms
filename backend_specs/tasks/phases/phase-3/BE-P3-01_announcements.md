```slc
@block TASK BE-P3-01
priority: high
intent: "Announcements: migration, CRUD, publish/pin/archive"
scope: phase-3
estimate: 45
depends_on: [contract/announcements_api.announcements_api, arch/content.content_module]

content:
  steps:
    - "Create announcements table + indexes (portal_id, publish_at, is_pinned)."
    - "Implement ANN-01..08 (list, get, create, update, publish, pin, archive, delete)."
    - "Sanitize body to restricted markdown; order pinned desc then publish_at desc; honor scheduled publish_at."
    - "Audit content.published / content.deleted."
acceptance_criteria:
  - "Non-admins receive only published (and scheduled-visible) items."
  - "Pinned announcements sort above others."
  - "Body renders escaped/sanitized; no raw HTML persists."
@end
```
