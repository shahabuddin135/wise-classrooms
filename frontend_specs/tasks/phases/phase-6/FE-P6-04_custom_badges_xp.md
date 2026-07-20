```slc
@block TASK FE-P6-04
priority: medium
intent: "Custom badges and owner XP adjust/reversal UI"
scope: phase-6
estimate: 45
depends_on: [contract/gamification_api.gamification_api, arch/admin_ui.admin_ui_module]

content:
  steps:
    - "Build custom badge create/edit (GAME-05/06): name, description, icon, rule_type + rule_config builder, xp_reward, active toggle."
    - "Build owner XP adjust (GAME-07): amount, event_type (correction/reversal), required reason, generated idempotency_key."
acceptance_criteria:
  - "Reason is required (422 blocks submit); duplicate idempotency_key (409) regenerates the key."
  - "Badge rule builder produces valid rule_config for each rule_type."
  - "Adjustments are confirmed and clearly labeled as corrections/reversals."
@end
```
