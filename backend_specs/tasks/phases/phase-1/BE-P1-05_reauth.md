```slc
@block TASK BE-P1-05
priority: high
intent: "Reauthentication endpoint gating high-risk owner actions"
scope: phase-1
estimate: 30
depends_on: [contract/auth_api.auth_api, SECURITY.security]

content:
  steps:
    - "Implement AUTH-08 reauth (verify password, stamp session recently-authenticated)."
    - "Expose requireRecentReauth() helper with a short validity window."
acceptance_criteria:
  - "Ownership transfer and permanent purge reject when reauth is stale (401 REAUTH_REQUIRED)."
  - "Fresh reauth allows the gated action within the window."
@end
```
