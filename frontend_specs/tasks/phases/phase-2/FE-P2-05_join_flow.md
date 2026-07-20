```slc
@block TASK FE-P2-05
priority: high
intent: "Join flow and membership states"
scope: phase-2
estimate: 45
depends_on: [contract/members_api.members_api, arch/portal_dashboard.portal_dashboard_module]

content:
  steps:
    - "Build /p/[slug]/join: code entry when join_mode='code'; open-join CTA otherwise; disabled state message."
    - "Require verified email (prompt to verify if not); consume MEMBER-01."
    - "Reflect membership state in header/CTAs after joining."
acceptance_criteria:
  - "422 invalid_code shows inline; 429 shows a cooldown; 409 already_member routes into the portal."
  - "join_mode='disabled' shows a clear 'joining is closed' message."
  - "After joining, student affordances appear without a full reload."
@end
```
