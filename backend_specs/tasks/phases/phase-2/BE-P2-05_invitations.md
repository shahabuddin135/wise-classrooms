```slc
@block TASK BE-P2-05
priority: high
intent: "Invitations: create and accept"
scope: phase-2
estimate: 45
depends_on: [contract/members_api.members_api, arch/portals.portals_module]

content:
  steps:
    - "Implement MEMBER-03 create invitation (admin/owner); admin-role invites require owner."
    - "Implement MEMBER-04 accept invitation (verified email); rate-limit acceptance."
    - "Create invited membership; on accept set status active + joined_at."
acceptance_criteria:
  - "Expired/invalid invitation token returns 400."
  - "Accepting yields an active membership with the invited role."
  - "Non-owner cannot invite an admin (403)."
@end
```
