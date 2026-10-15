# Frontend CONTRACT — Submissions API Consumption (WARM)

```slc
@block CONTRACT submissions_api
priority: critical
intent: "How the frontend consumes the Submissions API"
scope: file
depends_on: [arch/assignments_ui.assignments_ui_module]

content:
  mirror_of: "backend_specs/contract/submissions_api.submissions_api"
  consume:
    - id: SUB-07
      note: "request signed upload targets first; validate size/ext/count client-side for fast feedback (server re-validates); upload with progress + retry."
      errors: "422 file_rejected → per-file message; 403 not_member → prompt join."
    - id: SUB-01
      screen: "submission form"
      note: "assemble text/url/file_refs; disable on submit to prevent duplicates; show success state + status."
      errors: "409 closed_or_disallowed → message; 422 → field errors; 429 → cooldown."
    - id: SUB-02
      note: "resubmit CTA appears when needs_changes and policy allows. A new version starts from the latest: its files listed and removable (sent back as keep_file_ids), its text and link prefilled; new files add to the kept ones up to max_files. After a submit, 'Change or add files' reopens the form without a reload."
      errors: "409 resubmission_not_allowed → explain policy."
    - id: SUB-03
      screen: "submission history"
      note: "render versions + feedback timeline; latest status prominent."
    - id: [SUB-04, SUB-06]
      screen: "admin review queue + feedback thread"
    - id: SUB-05
      screen: "review action"
      note: "decision + message; bonus XP field requires reason when >0; on approve show applied XP + any badges."
      errors: "422 bonus_reason_required → inline."
    - id: SUB-08
      note: "fetch short-lived signed URL on demand to view/download a file; never store raw paths."
      errors: "403 → 'not allowed'; 404 → missing."
@end
```
