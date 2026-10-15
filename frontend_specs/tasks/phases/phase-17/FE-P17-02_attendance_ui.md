```slc
@block TASK FE-P17-02
priority: critical
intent: "One button for the student, one screen for the teacher"
scope: phase-17
depends_on: [BE-P17-01]
estimate: 90

content:
  - "CheckInCard: 'I'm here' while the window is open; before it, when it opens; after it, that the teacher can still mark them"
  - "It says which it is afterwards — 'you tapped in at 7:02' or 'your teacher took the register' — because those are different things to a student"
  - "RegisterPanel: the roster arrives with whoever tapped in already filled; Here/Late/Away/Excused per student, 'Mark the rest here', and one save for the class"
  - "Counts along the top; nothing is written until Save; the server's refusal is shown rather than swallowed"
  - "Attendance panel on the class page: register for teachers, check-in card for students, and a plain note while migration 0029 is unapplied"
  - "The student's overview shows classes attended and a streak once there is anything to show"

acceptance_criteria:
  - "attendance-panel.test.tsx: tapping in, the late warning, the closed window, a teacher's override, saving only what changed, and both failure paths"
@end
```
