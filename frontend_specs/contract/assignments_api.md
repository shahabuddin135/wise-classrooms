# Frontend CONTRACT — Assignments API Consumption (WARM)

```slc
@block CONTRACT assignments_api
priority: critical
intent: "How the frontend consumes the Assignments API"
scope: file
depends_on: [arch/assignments_ui.assignments_ui_module, arch/admin_ui.admin_ui_module]

content:
  mirror_of: "backend_specs/contract/assignments_api.assignments_api"
  consume:
    - id: ASGN-01
      screen: "assignments section"
      note: "filter tabs (active/completed/needs changes/closed) + search; each card shows my_submission_status for members."
    - id: ASGN-02
      screen: "assignment detail"
      note: "shows instructions, due, XP/badge reward, attachments, my_submission."
    - id: [ASGN-03, ASGN-04]
      screen: "edit mode assignment form"
      note: "submission_config builder (types/max_files/allowed_ext/max_bytes); validation inline."
    - id: [ASGN-05, ASGN-06, ASGN-07]
      note: "publish/close/archive with confirmations; publish notifies members."
    - id: [ASGN-08, ASGN-09]
      note: "attachment add (file/link) + remove."
    - id: ASGN-10
      note: "delete (confirm) / duplicate (clones as draft)."
  empty_state: "'No assignments yet' with admin CTA."
@end
```
