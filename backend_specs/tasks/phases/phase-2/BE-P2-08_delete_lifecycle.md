```slc
@block TASK BE-P2-08
priority: high
intent: "Portal soft-delete, restore, permanent purge, and export"
scope: phase-2
estimate: 45
depends_on: [contract/portals_api.portals_api, arch/portals.portals_module, SECURITY.security]

content:
  steps:
    - "Implement PORTAL-08 soft-delete (owner, confirm) setting deleted_at; PORTAL-09 restore."
    - "Implement PORTAL-10 purge: owner + recent reauth + confirm_slug; only on already soft-deleted portals; hard delete + cascade."
    - "Implement PORTAL-11 export (owner) producing a JSON bundle with no secrets/internal paths."
    - "Audit portal.deleted / portal.restored."
acceptance_criteria:
  - "Purge on a non-soft-deleted portal returns 409; slug mismatch 422."
  - "Soft-deleted portals are hidden from members but restorable."
  - "Export bundle contains no storage paths, secrets, or emails."
@end
```
