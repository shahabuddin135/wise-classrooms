```slc
@block PHASE be_phase_1_summary
priority: high
intent: "Auth & Profiles — overview and task order (progress tracked in task_index)"
scope: phase-1
depends_on: none

content:
  name: "Auth & Profiles"
  description: "Authentication, email verification, profiles, reauthentication"
  total_tasks: 6
  estimate: 195
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P1-01_signup_verification
    - BE-P1-02_login_session
    - BE-P1-03_password_reset
    - BE-P1-04_profile
    - BE-P1-05_reauth
    - BE-P1-06_google_signin
@end
```
