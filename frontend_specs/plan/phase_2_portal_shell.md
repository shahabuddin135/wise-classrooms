# Frontend PLAN — Phase 2: Portal Shell & Dashboard (WARM)

```slc
@block PLAN phase_2
priority: critical
intent: "Portal header, navigation, dashboard rendering, create + join"
scope: phase
depends_on: [plan/phase_1_auth.phase_1, arch/portal_dashboard.portal_dashboard_module, contract/portals_api.portals_api, contract/members_api.members_api]

content:
  goal: "The single-page dashboard renders with correct brand hierarchy and visibility gating; users create and join portals."
  milestones:
    - "M2.1 portal header (large portal name, small brand) + Share (PORTAL-03) — task FE-P2-01"
    - "M2.2 sticky section navigator (desktop + mobile) — task FE-P2-02"
    - "M2.3 portal page RSC + visibility gating + Home section (PORTAL-03) — task FE-P2-03"
    - "M2.4 create portal wizard + slug check (PORTAL-01/02) — task FE-P2-04"
    - "M2.5 join flow (open/code) + membership states (MEMBER-01) — task FE-P2-05"
  exit_criteria:
    - "Portal name visually dominates; brand stays small."
    - "Private/deleted portals render access-denied/not-found without leaking data."
@end
```
