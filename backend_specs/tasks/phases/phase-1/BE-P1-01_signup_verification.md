```slc
@block TASK BE-P1-01
priority: critical
intent: "Implement signup and email verification"
scope: phase-1
estimate: 45
depends_on: [contract/auth_api.auth_api, arch/auth.auth_module]

content:
  steps:
    - "Implement AUTH-01 signup (email, password min 8, display_name) via Supabase Auth."
    - "Trigger verification email; handle AUTH-03 verification callback + redirect."
    - "Return generic errors that avoid user enumeration."
acceptance_criteria:
  - "Unverified users cannot join a portal or submit."
  - "Duplicate email returns 409; weak/invalid input returns 422."
  - "Verification callback establishes a verified session."
@end
```
