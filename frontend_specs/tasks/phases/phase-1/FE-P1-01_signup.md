```slc
@block TASK FE-P1-01
priority: high
intent: "Signup screen and verification notice"
scope: phase-1
estimate: 30
depends_on: [contract/auth_api.auth_api, arch/auth_ui.auth_ui_module]

content:
  steps:
    - "Build signup form (email, password, display_name) with plain-language validation (consumes AUTH-01)."
    - "Show verification-notice screen with resend."
acceptance_criteria:
  - "409 email_in_use and 422 render friendly inline errors."
  - "After signup, user sees a clear 'verify your email' state."
  - "Form is one-hand mobile friendly with visible focus."
@end
```
