# Frontend ARCH — Assignments UI Module (WARM)

```slc
@block ARCH assignments_ui_module
priority: critical
intent: "Assignment cards, submission form + history, review UI, status display"
scope: file
depends_on: [contract/assignments_api.assignments_api, contract/submissions_api.submissions_api, arch/gamification_ui.gamification_ui_module, arch/shared_ui.shared_ui_module]

content:
  student_views:
    assignment_detail: "instructions, due date, XP reward, badge reward; explains exactly what to submit (ASGN-02)."
    submission_form: "supports text/url/file/multi per submission_config; client validation then server (SUB-01); files via SUB-07 signed upload with progress + retry."
    success_state: "clear confirmation + current status."
    history: "SUB-03 versions + feedback timeline; resubmit CTA when needs_changes (SUB-02)."
    status_display: "Not started, Submitted, Under review, Approved, Needs changes, Late, Closed — color + icon + text (never color alone)."
  admin_views:
    review_queue: "SUB-04 list by status; open submission, view files via signed URL (SUB-08)."
    review_action: "SUB-05 feedback + approve/request-changes/reject; optional bonus XP (5-25) with required reason field."
  ux:
    - "Direct mobile access to submit; forms as bottom sheets/full-screen dialogs on mobile."
    - "Duplicate-submit prevention (disable on submit, idempotent server)."
    - "Screen-reader announcements on submit success + review outcome."
  boundaries:
    - "Client never computes late/XP; displays server-provided values."
    - "Never expose other students' submissions or private feedback."
@end
```
