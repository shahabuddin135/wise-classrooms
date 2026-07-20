```slc
@block TASK BE-P5-04
priority: critical
intent: "Wire approval to XP award, badge evaluation, and notifications"
scope: phase-5
estimate: 45
depends_on: [contract/submissions_api.submissions_api, arch/gamification.gamification_module, arch/audit.audit_module]

content:
  steps:
    - "In SUB-05 approve path, call award_xp then evaluate_badges within the review transaction."
    - "Emit notifications: submission_approved, badge_unlocked, level_gained (when level increases)."
    - "Ensure the configured assignment reward is granted once per submission."
acceptance_criteria:
  - "Approving awards configured XP exactly once and evaluates badges."
  - "Level-up and badge-unlock notifications fire only on actual state change."
  - "Reverting/re-approving does not stack duplicate assignment XP."
@end
```
