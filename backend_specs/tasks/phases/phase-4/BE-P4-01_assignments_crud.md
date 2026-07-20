```slc
@block TASK BE-P4-01
priority: critical
intent: "Assignments + attachments: migration, CRUD, lifecycle"
scope: phase-4
estimate: 60
depends_on: [contract/assignments_api.assignments_api, arch/assignments.assignments_module]

content:
  steps:
    - "Create assignments + assignment_attachments tables + indexes (portal_id, status, due_at)."
    - "Implement ASGN-01..10 (list/filter, get, create, update, publish, close, archive, attachments add/remove, delete/duplicate)."
    - "On publish, notify members (new_assignment) and audit content.published."
acceptance_criteria:
  - "submission_config validated (types, max_files, allowed_ext, max_bytes)."
  - "Non-admins see only published assignments; filters work."
  - "Duplicate clones as a draft."
@end
```
