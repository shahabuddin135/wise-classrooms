```slc
@block TASK BE-P1-03
priority: high
intent: "Implement secure password reset request and confirmation"
scope: phase-1
estimate: 30
depends_on: [contract/auth_api.auth_api, arch/auth.auth_module]

content:
  steps:
    - "Implement AUTH-04 reset-request (always returns generic success) and AUTH-05 reset-confirm."
    - "Validate token + new password strength; rate-limit reset-request."
acceptance_criteria:
  - "reset-request never reveals whether an email exists."
  - "Expired/invalid tokens return 400; weak passwords return 422."
  - "Successful reset invalidates the old password."
@end
```
