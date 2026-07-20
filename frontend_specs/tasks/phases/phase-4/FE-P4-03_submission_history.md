```slc
@block TASK FE-P4-03
priority: high
intent: "Submission success, history, and resubmit"
scope: phase-4
estimate: 45
depends_on: [contract/submissions_api.submissions_api, arch/assignments_ui.assignments_ui_module]

content:
  steps:
    - "Render SUB-03 history: version timeline + feedback thread; latest status prominent."
    - "Show resubmit CTA when needs_changes and resubmission_policy allows (SUB-02)."
    - "Announce submission success + status changes to screen readers."
acceptance_criteria:
  - "Prior versions + feedback remain visible after resubmitting."
  - "409 resubmission_not_allowed explains the policy clearly."
  - "Students see only their own submission + private feedback."
@end
```
