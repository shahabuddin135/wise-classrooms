```slc
@block TASK FE-P1-03
priority: medium
intent: "Forgot and reset password screens"
scope: phase-1
estimate: 30
depends_on: [contract/auth_api.auth_api, arch/auth_ui.auth_ui_module]

content:
  steps:
    - "Build forgot-password (AUTH-04) that always shows a generic 'check your email' message."
    - "Build reset-password (AUTH-05) with token handling + password strength feedback."
acceptance_criteria:
  - "No user-enumeration signal in the forgot flow."
  - "400 invalid_token restarts the flow; 422 weak_password shows inline."
  - "Successful reset routes to login with a success toast."
@end
```
