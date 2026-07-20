```slc
@block TASK BE-P2-09
priority: critical
intent: "RLS policies for portals and portal_members"
scope: phase-2
estimate: 60
depends_on: [arch/portals.portals_module, SECURITY.security]

content:
  steps:
    - "portals SELECT: public/unlisted (deleted_at null) readable by anyone; private readable by active members; deleted readable by owner only."
    - "portals INSERT/UPDATE/DELETE: restricted to admin/owner (owner-only for owner-only fields)."
    - "portal_members SELECT: active members of same portal; INSERT/UPDATE role/status per owner (admins for student status only)."
    - "Verify cross-portal ID access is impossible under RLS."
acceptance_criteria:
  - "A member of portal A cannot read/write portal B rows via B's IDs."
  - "Anonymous cannot read private portal or membership rows."
  - "RLS tests (P7) pass for every policy branch."
@end
```
