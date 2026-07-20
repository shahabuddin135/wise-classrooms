```slc
@block TASK BE-P4-04
priority: critical
intent: "Submit and resubmit with trusted timestamp and version history"
scope: phase-4
estimate: 60
depends_on: [contract/submissions_api.submissions_api, arch/assignments.assignments_module, SECURITY.security]

content:
  steps:
    - "Implement SUB-01 submit: verify active member + published + not closed; validate config; create version (current_version+1); status→submitted; set trusted submitted_at."
    - "Implement SUB-02 resubmit per resubmission_policy; add new version, preserve prior versions + feedback."
    - "Implement SUB-03 get my submission + history; compute late server-side from due_at."
    - "Rate-limit submit/resubmit; prevent duplicate concurrent submissions."
acceptance_criteria:
  - "Resubmission never erases prior versions or feedback (D4)."
  - "Late flag derives from server time vs due_at, not client input."
  - "Closed/disallowed states return 409; students touch only their own submission."
@end
```
