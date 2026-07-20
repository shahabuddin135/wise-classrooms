```slc
@block TASK BE-P0-04
priority: critical
intent: "RLS baseline (enable + default-deny) and membership SQL helper functions"
scope: phase-0
estimate: 60
depends_on: [arch/portals.portals_module, SECURITY.security]

content:
  steps:
    - "Enable RLS on profiles, portals, portal_members (and set default-deny posture for all future tables)."
    - "Create SQL helper fns: is_member(portal), member_role(portal), is_active_admin(portal), is_owner(portal)."
    - "profiles policies: self-update; public display fields readable."
    - "Add the partial unique index enforcing one active owner per portal."
acceptance_criteria:
  - "No table is readable without a matching policy (default-deny verified)."
  - "Helper fns return correct role for seeded memberships."
  - "Inserting a second active owner for a portal fails at the DB."
@end
```
