# Backend PLAN — Phase 2: Portals & Membership (WARM)

```slc
@block PLAN phase_2
priority: critical
intent: "Portal lifecycle, membership, roles, joining, invitations, ownership"
scope: phase
depends_on: [plan/phase_1_auth.phase_1, arch/portals.portals_module, contract/portals_api.portals_api, contract/members_api.members_api]

content:
  goal: "Users create portals, manage settings, and members join/are invited with correct role enforcement and one-owner guarantee."
  milestones:
    - "M2.1 create portal + slug check + owner membership (PORTAL-01/02) — task BE-P2-01"
    - "M2.2 get portal by slug with visibility gating + my portals (PORTAL-03/04) — task BE-P2-02"
    - "M2.3 update presentation + owner-only settings (PORTAL-05/06) — task BE-P2-03"
    - "M2.4 join (open/code) + regenerate code, rate-limited (MEMBER-01/02) — task BE-P2-04"
    - "M2.5 invitations create/accept (MEMBER-03/04) — task BE-P2-05"
    - "M2.6 member list, role change, suspend, leave, nickname (MEMBER-05..09) — task BE-P2-06"
    - "M2.7 ownership transfer with reauth + atomic swap (PORTAL-07) — task BE-P2-07"
    - "M2.8 soft-delete/restore/purge + export (PORTAL-08..11) — task BE-P2-08"
    - "M2.9 portal RLS policies (visibility + membership) — task BE-P2-09"
  exit_criteria:
    - "Exactly one active owner enforced by DB constraint."
    - "Private portals invisible to non-members; cross-portal ID access impossible."
@end
```
