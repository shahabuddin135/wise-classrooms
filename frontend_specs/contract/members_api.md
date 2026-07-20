# Frontend CONTRACT — Members API Consumption (WARM)

```slc
@block CONTRACT members_api
priority: high
intent: "How the frontend consumes the Members API"
scope: file
depends_on: [arch/admin_ui.admin_ui_module, arch/portal_dashboard.portal_dashboard_module]

content:
  mirror_of: "backend_specs/contract/members_api.members_api"
  consume:
    - id: MEMBER-01
      screen: "/p/[slug]/join"
      request: "code when join_mode='code'; verified-email required (else prompt to verify)."
      errors: "403 join_disabled → message; 409 already_member → go to portal; 422 invalid_code → inline; 429 → cooldown."
    - id: MEMBER-02
      screen: "settings → class code"
      note: "regenerate shows new code once."
    - id: [MEMBER-03, MEMBER-04]
      note: "invite by email/user; accept via invitation link; admin-role invite offered only to owner."
    - id: MEMBER-05
      screen: "members list"
      note: "render display_name + role + status; never email."
    - id: [MEMBER-06, MEMBER-07]
      note: "role change (owner-gated) + suspend/reactivate with confirmations."
      errors: "409 cannot_change_owner / cannot_suspend_owner → disabled + message."
    - id: MEMBER-08
      note: "Leave portal with confirm; owner sees 'transfer ownership first' guard."
    - id: MEMBER-09
      note: "nickname field shown when leaderboard_name_mode='nickname'."
@end
```
