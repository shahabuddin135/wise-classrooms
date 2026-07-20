```slc
@block TASK BE-P1-02
priority: critical
intent: "Implement login, session handling, and signout"
scope: phase-1
estimate: 30
depends_on: [contract/auth_api.auth_api, arch/auth.auth_module]

content:
  steps:
    - "Implement AUTH-02 login with secure cookie session; AUTH-06 refresh via supabase-js; AUTH-07 signout."
    - "Block login for unverified emails (403 email_not_verified)."
    - "Wire middleware to expose session to server components without trusting client role."
acceptance_criteria:
  - "Session persists across reload and refreshes silently."
  - "Signout clears the session on the current device."
  - "Invalid credentials return 401 without leaking which field failed."
@end
```
