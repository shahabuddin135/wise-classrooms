# Backend PLAN — Phase 4: Assignments & Submissions (WARM)

```slc
@block PLAN phase_4
priority: critical
intent: "Assignments, submissions with versions, private files, review flow"
scope: phase
depends_on: [plan/phase_2_portals.phase_2, arch/assignments.assignments_module, arch/storage.storage_module, contract/assignments_api.assignments_api, contract/submissions_api.submissions_api]

content:
  goal: "Admins publish assignments; students submit/resubmit with preserved history and private files; admins review with a strict state machine."
  milestones:
    - "M4.1 assignments + attachments migration + CRUD + lifecycle (ASGN-01..10) — task BE-P4-01"
    - "M4.2 submissions/versions/files/feedback migration + constraints — task BE-P4-02"
    - "M4.3 private upload target + validation (SUB-07) — task BE-P4-03"
    - "M4.4 submit + resubmit with server timestamp + version history (SUB-01/02/03) — task BE-P4-04"
    - "M4.5 review queue + review action wiring XP hook (SUB-04/05/06) — task BE-P4-05"
    - "M4.6 signed submission file access with authorization (SUB-08) — task BE-P4-06"
    - "M4.7 assignments/submissions RLS — task BE-P4-07"
  exit_criteria:
    - "Students access only own submissions; late computed server-side."
    - "Resubmission preserves prior versions + feedback."
    - "Approval hooks XP idempotently (implemented in P5)."
@end
```
