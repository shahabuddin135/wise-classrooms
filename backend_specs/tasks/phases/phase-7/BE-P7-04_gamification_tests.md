```slc
@block TASK BE-P7-04
priority: high
intent: "Gamification test suite"
scope: phase-7
estimate: 60
depends_on: [arch/gamification.gamification_module]

content:
  steps:
    - "Test duplicate XP prevention (idempotency), duplicate badge prevention (unique guard), and leaderboard calculation (weekly + all-time)."
    - "Test level_for_xp boundaries and XP reversal/correction math."
acceptance_criteria:
  - "Repeated approval awards assignment XP exactly once."
  - "Re-evaluation never duplicates a badge."
  - "Leaderboard totals match ledger-derived expectations."
@end
```
