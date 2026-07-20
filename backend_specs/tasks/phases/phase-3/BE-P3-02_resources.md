```slc
@block TASK BE-P3-02
priority: high
intent: "Resources: migration, CRUD, feature/reorder, signed download"
scope: phase-3
estimate: 45
depends_on: [contract/resources_api.resources_api, arch/content.content_module, arch/storage.storage_module]

content:
  steps:
    - "Create resources table + indexes (portal_id, sort_order, category)."
    - "Implement RES-01..07 (list, create, update, publish/feature, reorder, delete, signed download)."
    - "Flag external URLs so UI warns 'leaves the portal'; prevent open redirects."
    - "Stored files use generated keys; signed download honors visibility."
acceptance_criteria:
  - "Reorder persists sort_order for the provided id list."
  - "External link resources are marked external; no open-redirect vector."
  - "Member-only resource files are not downloadable by viewers."
@end
```
