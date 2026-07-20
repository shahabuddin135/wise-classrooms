```slc
@block TASK BE-P5-07
priority: medium
intent: "Custom badge CRUD and owner XP adjust/reversal"
scope: phase-5
estimate: 45
depends_on: [contract/gamification_api.gamification_api, arch/gamification.gamification_module, SECURITY.security]

content:
  steps:
    - "Implement GAME-05 create + GAME-06 update/deactivate custom badges (admin/owner)."
    - "Implement GAME-07 xp-adjust (owner): owner_correction/xp_reversal with required reason + idempotency_key; audit xp.adjusted."
acceptance_criteria:
  - "Adjust with a duplicate idempotency_key returns 409."
  - "Reason is required (422 otherwise); negative amounts allowed for reversals."
  - "Adjustments never re-grant normal assignment XP."
@end
```
