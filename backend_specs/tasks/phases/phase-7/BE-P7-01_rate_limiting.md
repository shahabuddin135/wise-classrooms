```slc
@block TASK BE-P7-01
priority: high
intent: "Rate limiting across sensitive endpoints"
scope: phase-7
estimate: 45
depends_on: [SECURITY.security, CONSTRAINTS.limits]

content:
  steps:
    - "Add rate limiting to: login, signup, password reset, class-code join, invitation accept, assignment submit, file upload, and abusive public reads."
    - "Use per-identity + per-IP limits with a shared limiter utility; return 429 RATE_LIMITED."
acceptance_criteria:
  - "Exceeding limits returns 429 with a retry hint."
  - "Class-code brute force is throttled effectively."
  - "Limits are configurable and documented."
@end
```
