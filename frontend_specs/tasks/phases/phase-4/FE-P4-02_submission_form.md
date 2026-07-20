```slc
@block TASK FE-P4-02
priority: critical
intent: "Assignment detail, submission form, and signed upload"
scope: phase-4
estimate: 60
depends_on: [contract/assignments_api.assignments_api, contract/submissions_api.submissions_api, arch/assignments_ui.assignments_ui_module]

content:
  steps:
    - "Render ASGN-02 detail: instructions, due, XP/badge reward, attachments; explain exactly what to submit."
    - "Build submission form per submission_config (text/url/file/multi); client-validate then submit (SUB-01)."
    - "Files: request signed targets (SUB-07), upload with progress + retry; disable submit to prevent duplicates; show success state."
acceptance_criteria:
  - "422 file_rejected shows per-file reasons; 409 closed/disallowed explained."
  - "Duplicate submit is prevented; success state shows current status."
  - "Mobile uses a bottom sheet/full-screen dialog for the form."
@end
```
