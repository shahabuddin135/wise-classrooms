```slc
@block TASK BE-P6-04
priority: medium
intent: "Account deletion with owned-portal guard and reauth"
scope: phase-6
estimate: 30
depends_on: [contract/audit_api.audit_api, arch/portals.portals_module, SECURITY.security]

content:
  steps:
    - "Implement AUDIT-04 delete my account: require recent reauth."
    - "Block if the user owns portals not yet transferred/deleted (409)."
    - "Remove/anonymize personal data per data-privacy requirement."
acceptance_criteria:
  - "Deletion without reauth returns 401 REAUTH_REQUIRED."
  - "Owner with live portals must transfer or delete them first."
  - "Post-deletion, personal data is removed/anonymized."
@end
```
