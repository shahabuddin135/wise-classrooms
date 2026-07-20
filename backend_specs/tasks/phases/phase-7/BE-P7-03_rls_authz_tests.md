```slc
@block TASK BE-P7-03
priority: high
intent: "RLS and authorization test suite"
scope: phase-7
estimate: 90
depends_on: [SECURITY.security, arch/portals.portals_module]

content:
  steps:
    - "Test tenant isolation (A cannot access B), visibility (public/unlisted/private), submission authorization, file access authorization, ownership transfer, portal deletion restrictions."
    - "Test role/permission helpers and owner-only actions."
acceptance_criteria:
  - "Every RLS policy branch has an allow + deny test."
  - "Cross-portal access attempts fail in tests."
  - "Owner-only actions reject admins/students."
@end
```
