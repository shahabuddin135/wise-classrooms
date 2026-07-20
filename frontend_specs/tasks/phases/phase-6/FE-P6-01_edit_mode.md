```slc
@block TASK FE-P6-01
priority: high
intent: "Edit Mode framework and content editors"
scope: phase-6
estimate: 60
depends_on: [arch/admin_ui.admin_ui_module, contract/announcements_api.announcements_api, contract/assignments_api.assignments_api, contract/resources_api.resources_api, contract/media_api.media_api]

content:
  steps:
    - "Build Edit Mode toggle + slide-over/modal/inline editing framework."
    - "Content editors for announcements, assignments, resources, media: add/edit/duplicate/publish/unpublish/archive/delete."
    - "Drag-and-drop reorder with keyboard alternatives (RES-05/MEDIA-05); autosave drafts; show last editor + time."
    - "Preview as viewer / preview as student."
acceptance_criteria:
  - "Every destructive action has confirmation with clear consequences."
  - "Publishing is an intentional action distinct from autosave."
  - "Reorder is operable by keyboard, not just pointer."
@end
```
