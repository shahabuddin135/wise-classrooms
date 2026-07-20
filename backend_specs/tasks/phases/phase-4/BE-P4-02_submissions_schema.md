```slc
@block TASK BE-P4-02
priority: critical
intent: "Submissions, versions, files, feedback: migration + constraints"
scope: phase-4
estimate: 45
depends_on: [arch/assignments.assignments_module, SECURITY.security]

content:
  steps:
    - "Create submissions (unique assignment_id,student_id), submission_versions (unique submission_id,version_number), submission_files, submission_feedback."
    - "Add status enum + indexes (portal_id, assignment_id, student_id, status)."
    - "Constrain review fields so students cannot set them."
acceptance_criteria:
  - "One submission row per student per assignment; versions carry history."
  - "Version numbers are monotonic per submission."
  - "Schema matches arch/assignments exactly."
@end
```
