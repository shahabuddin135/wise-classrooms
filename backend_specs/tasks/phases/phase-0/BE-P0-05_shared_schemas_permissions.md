```slc
@block TASK BE-P0-05
priority: critical
intent: "Shared Zod schemas and reusable server permission helpers"
scope: phase-0
estimate: 45
depends_on: [contract/contract_index.contract_index, SECURITY.security]

content:
  steps:
    - "Create a shared schema module (used by client forms + server actions) for auth, portal, membership, content, assignment, submission inputs."
    - "Create permission helpers: requireUser(), requireVerified(), requireMembership(portal), requireRole(portal, roles[]), requireRecentReauth()."
    - "Standardize error mapping to the contract error codes (401/403/404/409/422/429/500)."
acceptance_criteria:
  - "A mutation using requireRole rejects non-members with 403 and unauthenticated with 401."
  - "Same Zod schema validates identically on client and server."
  - "Unit tests cover each permission helper's allow/deny matrix."
@end
```
