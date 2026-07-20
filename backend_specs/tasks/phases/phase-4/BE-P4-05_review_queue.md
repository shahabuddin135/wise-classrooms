```slc
@block TASK BE-P4-05
priority: critical
intent: "Review queue and review action with XP hook point"
scope: phase-4
estimate: 60
depends_on: [contract/submissions_api.submissions_api, arch/assignments.assignments_module, arch/gamification.gamification_module]

content:
  steps:
    - "Implement SUB-04 review queue (admin/owner) + SUB-06 feedback thread."
    - "Implement SUB-05 review: decision comment/approve/request_changes/reject with feedback; state transitions."
    - "On approve, call award_xp(idempotency_key='assignment_approved:{subId}') + evaluate_badges (impl in P5) and notify."
    - "Support optional bonus_xp (5-25) requiring bonus_reason → xp_event approved_bonus; audit assignment.reviewed."
acceptance_criteria:
  - "Approving the same submission twice never awards assignment XP twice (idempotent)."
  - "Bonus XP without a reason returns 422; amount clamped to 5-25."
  - "Students cannot invoke review; only portal admin/owner."
@end
```
