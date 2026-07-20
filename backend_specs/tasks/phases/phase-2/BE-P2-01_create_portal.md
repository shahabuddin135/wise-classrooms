```slc
@block TASK BE-P2-01
priority: critical
intent: "Create portal with slug check and owner membership"
scope: phase-2
estimate: 45
depends_on: [contract/portals_api.portals_api, arch/portals.portals_module]

content:
  steps:
    - "Implement PORTAL-02 slug availability + PORTAL-01 create in one transaction (portal + owner membership)."
    - "Generate optional class code, store only join_code_hash, return plaintext once."
    - "Write audit portal.created."
acceptance_criteria:
  - "Creator becomes the single active owner."
  - "Duplicate slug returns 409; invalid fields 422."
  - "Only a hash of the class code is persisted."
@end
```
