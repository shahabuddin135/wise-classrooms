# Backend PLAN — Phase 1: Auth & Profiles (WARM)

```slc
@block PLAN phase_1
priority: critical
intent: "Authentication, email verification, profiles, reauth"
scope: phase
depends_on: [plan/phase_0_foundations.phase_0, arch/auth.auth_module, contract/auth_api.auth_api]

content:
  goal: "Users can sign up, verify, log in, reset passwords, manage a profile, and reauthenticate for high-risk actions."
  milestones:
    - "M1.1 signup + email verification (AUTH-01/03) — task BE-P1-01"
    - "M1.2 login + session + signout (AUTH-02/06/07) — task BE-P1-02"
    - "M1.3 password reset request + confirm (AUTH-04/05) — task BE-P1-03"
    - "M1.4 profile create-on-first-login + get/update (AUTH-09/10) — task BE-P1-04"
    - "M1.5 reauthenticate endpoint for high-risk actions (AUTH-08) — task BE-P1-05"
    - "M1.6 optional Google sign-in (AUTH-11) — task BE-P1-06"
  exit_criteria:
    - "Verified email required before joining/submitting."
    - "Profiles RLS: self-update only; public display fields readable."
@end
```
