# Frontend CONTRACT — Gamification API Consumption (WARM)

```slc
@block CONTRACT gamification_api
priority: high
intent: "How the frontend consumes the Gamification API"
scope: file
depends_on: [arch/gamification_ui.gamification_ui_module, arch/admin_ui.admin_ui_module]

content:
  mirror_of: "backend_specs/contract/gamification_api.gamification_api"
  note: "No client endpoint grants XP/badges; awards are server-internal. Frontend only reads + admin-configures."
  consume:
    - id: GAME-01
      screen: "header + profile progress"
      note: "render level, XP, xp_for_next, progress bar; celebrate level-up when it changes."
    - id: GAME-02
      screen: "badge shelf"
    - id: GAME-03
      screen: "leaderboard section"
      note: "weekly/all-time toggle; top3 + my_position; names per mode; hide on 403 leaderboard_hidden."
    - id: GAME-04
      note: "badge catalog view."
    - id: [GAME-05, GAME-06]
      screen: "edit mode custom badges"
      note: "rule_type + rule_config builder; activate/deactivate."
    - id: GAME-07
      screen: "member XP adjust (owner)"
      note: "amount + reason (required) + generated idempotency_key; confirm."
      errors: "409 duplicate_idempotency_key → regenerate; 422 reason_required → inline."
@end
```
