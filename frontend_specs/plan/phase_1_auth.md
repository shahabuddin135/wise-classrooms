# Frontend PLAN — Phase 1: Auth UI (WARM)

```slc
@block PLAN phase_1
priority: critical
intent: "Authentication screens and guards"
scope: phase
depends_on: [plan/phase_0_foundations.phase_0, arch/auth_ui.auth_ui_module, contract/auth_api.auth_api]

content:
  goal: "Users can sign up, verify, log in, reset passwords, edit profile, and reauthenticate."
  milestones:
    - "M1.1 signup + verification notice (AUTH-01/03) — task FE-P1-01"
    - "M1.2 login + session guards + verify banner (AUTH-02) — task FE-P1-02"
    - "M1.3 forgot/reset password (AUTH-04/05) — task FE-P1-03"
    - "M1.4 profile + reauth dialog (AUTH-08/09/10) — task FE-P1-04"
  exit_criteria:
    - "Protected routes redirect unauthenticated users to /login with return path."
    - "Unverified users are blocked from join/submit with clear guidance."
@end
```
