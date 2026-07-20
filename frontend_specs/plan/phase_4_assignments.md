# Frontend PLAN — Phase 4: Assignments & Submissions UI (WARM)

```slc
@block PLAN phase_4
priority: critical
intent: "Assignment views, submission + upload, history, admin review"
scope: phase
depends_on: [plan/phase_2_portal_shell.phase_2, arch/assignments_ui.assignments_ui_module, contract/assignments_api.assignments_api, contract/submissions_api.submissions_api]

content:
  goal: "Students submit and resubmit with clear status; admins review with feedback and outcomes."
  milestones:
    - "M4.1 assignment list + filters + search + status cards (ASGN-01) — task FE-P4-01"
    - "M4.2 assignment detail + submission form + signed upload with progress/retry (ASGN-02, SUB-01/07) — task FE-P4-02"
    - "M4.3 submission success + history + resubmit (SUB-02/03) — task FE-P4-03"
    - "M4.4 admin review queue + review action + signed file view (SUB-04/05/06/08) — task FE-P4-04"
  exit_criteria:
    - "Status shown with color + icon + text; duplicate submit prevented."
    - "Resubmission preserves history; private files fetched via signed URL only."
@end
```
