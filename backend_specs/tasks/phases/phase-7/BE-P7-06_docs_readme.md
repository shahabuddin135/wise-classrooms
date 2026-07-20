```slc
@block TASK BE-P7-06
priority: high
intent: "README and setup/deploy/security documentation"
scope: phase-7
estimate: 60
depends_on: [CONSTRAINTS.constraints, SECURITY.security]

content:
  steps:
    - "Write README covering: required env vars, Supabase project creation, applying migrations, seeding demo data, running locally, running tests, deploying to Vercel."
    - "Document how roles + RLS work and how private file access (signed URLs) works."
    - "Include an architecture summary + security notes; reference {PLACEHOLDER} tokens, not real values."
acceptance_criteria:
  - "A new developer can reproduce the environment from the README alone."
  - "Docs contain no secrets, real names, or internal URLs."
  - "Roles/RLS/private-file behavior are clearly explained."
@end
```
