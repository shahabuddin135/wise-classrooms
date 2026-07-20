```slc
@block TASK BE-P1-06
priority: low
intent: "Optional Google sign-in (only if cleanly configured)"
scope: phase-1
estimate: 30
depends_on: [contract/auth_api.auth_api, arch/auth.auth_module]

content:
  steps:
    - "Implement AUTH-11 Google OAuth flow via Supabase Auth."
    - "Ensure profile row is created on first OAuth login."
    - "Feature-flag so absence of OAuth config cleanly hides the option."
acceptance_criteria:
  - "Google sign-in yields a valid session + profile when configured."
  - "When not configured, no broken UI or endpoint is exposed."
@end
```
