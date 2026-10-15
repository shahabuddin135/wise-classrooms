```slc
@block TASK FE-P21-01
priority: high
intent: "Understood in ten seconds, started in one"
scope: phase-21
depends_on: [plan/phase_21_front_door.phase_21]
estimate: 300

content:
  - "Landing page sections: hero, the note (phone mock with a real drafted note and three labelled parts), why it works (three sourced numbers), how it works (three steps), what's included (six), compared with Google Classroom (sourced), FAQ, closing call to action"
  - "/me: Up next across classrooms, classroom cards with role and next class"
  - "Pick-up strip recommendations: Schedule your first class, Share your class link, Set your fee, Send this week's notes, Tap in: class is on"

acceptance_criteria:
  - "landing.test.tsx: one primary action repeated, every research and competitor claim has a source link, no em dashes in visible copy"
  - "pick-up.test.ts: each recommendation appears only while its condition holds, after urgent cards"
@end
```
