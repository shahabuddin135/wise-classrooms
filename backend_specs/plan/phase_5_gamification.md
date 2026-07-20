# Backend PLAN — Phase 5: Gamification (WARM)

```slc
@block PLAN phase_5
priority: critical
intent: "XP ledger, levels, badges, leaderboard with idempotent awards"
scope: phase
depends_on: [plan/phase_4_assignments.phase_4, arch/gamification.gamification_module, contract/gamification_api.gamification_api]

content:
  goal: "Approvals award XP once; levels + badges computed server-side; leaderboard honors privacy."
  milestones:
    - "M5.1 xp_events + badges + user_badges + aggregate migration + constraints — task BE-P5-01"
    - "M5.2 award_xp server fn (idempotent by key) + level_for_xp curve — task BE-P5-02"
    - "M5.3 evaluate_badges server fn (default rules, idempotent) — task BE-P5-03"
    - "M5.4 wire approval → award_xp + evaluate_badges + notifications — task BE-P5-04"
    - "M5.5 progress + badges read (GAME-01/02/04) — task BE-P5-05"
    - "M5.6 leaderboard weekly/all-time with privacy + name mode (GAME-03) — task BE-P5-06"
    - "M5.7 custom badge CRUD (GAME-05/06) + XP adjust/reversal (GAME-07) — task BE-P5-07"
    - "M5.8 gamification RLS + seed default badge templates — task BE-P5-08"
  exit_criteria:
    - "Same assignment XP never granted twice (idempotency)."
    - "No duplicate badges (unique guard)."
    - "Leaderboard never exposes email."
@end
```
