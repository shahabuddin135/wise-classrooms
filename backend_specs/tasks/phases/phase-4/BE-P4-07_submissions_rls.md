```slc
@block TASK BE-P4-07
priority: critical
intent: "RLS for assignments and submission tables"
scope: phase-4
estimate: 60
depends_on: [arch/assignments.assignments_module, SECURITY.security]

content:
  steps:
    - "assignments: published readable per visibility; drafts admin/owner; writes admin/owner."
    - "submissions/versions/files/feedback: student reads/writes only own; admin/owner of portal reads all + writes review fields only."
    - "Ensure students cannot update status/reviewed_by/reviewed_at."
acceptance_criteria:
  - "Student A cannot read Student B's submission rows."
  - "Students cannot set any review field via RLS-permitted writes."
  - "Admins see all portal submissions but cannot cross portals."
@end
```
