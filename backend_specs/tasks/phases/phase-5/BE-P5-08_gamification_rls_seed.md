```slc
@block TASK BE-P5-08
priority: high
intent: "Gamification RLS and default badge template seeding"
scope: phase-5
estimate: 45
depends_on: [arch/gamification.gamification_module, SECURITY.security]

content:
  steps:
    - "RLS: xp_events readable per privacy/self, writes server-only; user_badges readable per leaderboard privacy + self, writes server-only; badges templates readable to admins, custom to members, writes admin/owner."
    - "Seed system badge templates (First Step, On a Roll, Resource Explorer, Early Bird, Perfect Week, Class Champion)."
acceptance_criteria:
  - "Students cannot insert xp_events or user_badges through any RLS-permitted path."
  - "Default badge templates exist and are attachable to portals."
  - "Custom badges of portal A are invisible to portal B."
@end
```
