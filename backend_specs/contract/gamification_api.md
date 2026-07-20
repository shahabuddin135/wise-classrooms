# Backend CONTRACT — Gamification API (WARM)

```slc
@block CONTRACT gamification_api
priority: high
intent: "XP summary, levels, badges, leaderboard"
scope: file
depends_on: [arch/gamification.gamification_module, arch/portals.portals_module, SECURITY.security]

content:
  note: "XP and badge AWARDS are server-internal (invoked by SUB-05 review). There is no client endpoint to grant XP or badges. These endpoints are read + admin-config only."
  endpoints:
    - id: GAME-01
      op: "Get my progress"
      method: "GET /api/portals/:id/me/progress"
      auth: "session + member"
      response: "200 { total_xp, level, xp_into_level, xp_for_next, badge_count, recent_events:[safe] }"

    - id: GAME-02
      op: "Get user badges"
      method: "GET /api/portals/:id/me/badges"
      auth: "session + member"
      response: "200 { badges: [{ badge, awarded_at }] }"

    - id: GAME-03
      op: "Get leaderboard"
      method: "GET /api/portals/:id/leaderboard"
      auth: "per leaderboard_visibility (everyone/members/hidden)"
      request: "query: { range: 'weekly'|'all_time' }"
      response: "200 { top3, rows:[{ display_name_per_mode, total_xp, level, badge_count }], my_position? }"
      errors: [403 leaderboard_hidden]
      notes: "Names rendered per leaderboard_name_mode; email never included."

    - id: GAME-04
      op: "List badges (catalog)"
      method: "GET /api/portals/:id/badges"
      auth: "session + member (custom) / admin (templates)"
      response: "200 { badges: [...] }"

    - id: GAME-05
      op: "Create custom badge"
      method: "POST /api/portals/:id/badges"
      auth: "session + admin/owner"
      request: "{ name, description?, icon?, rule_type, rule_config, xp_reward?, is_active? }"
      response: "201 { badge }"
      errors: [422 VALIDATION_ERROR, 403 FORBIDDEN]

    - id: GAME-06
      op: "Update / deactivate badge"
      method: "PATCH /api/portals/:id/badges/:badgeId"
      auth: "session + admin/owner"
      request: "{ ...editable, is_active? }"
      response: "200 { badge }"

    - id: GAME-07
      op: "Adjust XP (owner correction / reversal)"
      method: "POST /api/portals/:id/members/:userId/xp-adjust"
      auth: "session + owner"
      request: "{ amount, event_type: 'owner_correction'|'xp_reversal', reason (required), idempotency_key }"
      response: "200 { xp_event, new_total }"
      errors: [403 FORBIDDEN, 409 duplicate_idempotency_key, 422 reason_required]
      side_effects: "audit xp.adjusted. Never grants normal assignment XP twice."
@end
```
