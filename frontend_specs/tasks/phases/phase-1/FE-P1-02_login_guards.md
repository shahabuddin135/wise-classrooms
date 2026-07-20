```slc
@block TASK FE-P1-02
priority: high
intent: "Login screen, session guards, and verify banner"
scope: phase-1
estimate: 30
depends_on: [contract/auth_api.auth_api, arch/auth_ui.auth_ui_module]

content:
  steps:
    - "Build login form (AUTH-02) with friendly errors + reset link."
    - "Persistent 'verify email' banner for unverified users; block join/submit CTAs."
    - "Redirect to return path after login."
acceptance_criteria:
  - "401 shows a non-specific 'email or password is incorrect'."
  - "403 email_not_verified offers a resend action."
  - "Unverified users cannot reach join/submit actions."
@end
```
