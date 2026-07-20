```slc
@block TASK BE-P2-07
priority: critical
intent: "Ownership transfer with reauth and atomic role swap"
scope: phase-2
estimate: 45
depends_on: [contract/portals_api.portals_api, arch/portals.portals_module, SECURITY.security]

content:
  steps:
    - "Implement PORTAL-07 transfer: require owner + recent reauth."
    - "In one transaction, demote current owner→admin and promote target→owner, respecting the one-active-owner constraint."
    - "Target must be an active member; audit ownership.transferred."
acceptance_criteria:
  - "Transfer without recent reauth returns 401 REAUTH_REQUIRED."
  - "At all times exactly one active owner exists (no constraint violation window)."
  - "Transferring to a non-member returns 409."
@end
```
