```slc
@block TASK BE-P5-06
priority: high
intent: "Leaderboard weekly/all-time with privacy and name mode"
scope: phase-5
estimate: 45
depends_on: [contract/gamification_api.gamification_api, arch/gamification.gamification_module, arch/portals.portals_module]

content:
  steps:
    - "Implement GAME-03 leaderboard: weekly (current-week XP sum) and all-time (aggregate)."
    - "Honor leaderboard_visibility (everyone/members/hidden) and render names per leaderboard_name_mode (full/first_initial/nickname)."
    - "Return top3 + rows + current user's position; never include emails."
acceptance_criteria:
  - "Hidden leaderboard returns 403 to unauthorized callers."
  - "Names respect the configured name mode; no email ever appears."
  - "Weekly totals reset by week boundary; all-time matches aggregate."
@end
```
