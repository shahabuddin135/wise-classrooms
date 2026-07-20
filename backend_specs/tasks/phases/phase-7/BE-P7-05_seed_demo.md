```slc
@block TASK BE-P7-05
priority: medium
intent: "Seed script for the demonstration portal"
scope: phase-7
estimate: 60
depends_on: [CONTEXT.context, arch/portals.portals_module, arch/gamification.gamification_module]

content:
  steps:
    - "Seed portal 'AI Summer Camp — Batch 4' with 3 announcements, 4 assignments in different states, 6 resources, 4 media items."
    - "Seed 8+ demo students, XP events, multiple badges, and weekly + all-time leaderboard examples."
    - "Use {PLACEHOLDER}/generated demo identities; no real names or insecure production credentials."
acceptance_criteria:
  - "Seed runs idempotently and produces a populated demo portal."
  - "No demo accounts or insecure credentials are exposed in production."
  - "Leaderboard shows realistic weekly + all-time standings."
@end
```
