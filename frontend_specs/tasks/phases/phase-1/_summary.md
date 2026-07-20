```slc
@block PHASE fe_phase_1_summary
priority: high
intent: "Auth UI — overview and task order (progress tracked in task_index)"
scope: phase-1
depends_on: none

content:
  name: "Auth UI"
  description: "Auth screens, session guards, reauth dialog"
  total_tasks: 4
  estimate: 120
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - FE-P1-01_signup
    - FE-P1-02_login_guards
    - FE-P1-03_password_reset
    - FE-P1-04_profile_reauth
@end
```
