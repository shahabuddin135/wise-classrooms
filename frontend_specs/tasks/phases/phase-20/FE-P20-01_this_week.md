```slc
@block TASK FE-P20-01
priority: critical
intent: "Two minutes on a Monday: who needs you, and a note for each family"
scope: phase-20
depends_on: [BE-P20-01]
estimate: 240

content:
  - "/p/{slug}/week ('This week', Manage group): the window, families heard from in 14 days, notes sent this week, then every student worst first"
  - "Each student: concerns and good news as words with icons, the numbers line, the editable note, Send on WhatsApp, Copy, Skip; already sent shows when"
  - "Family link per student: make, copy, revoke; once made, the note includes it"
  - "The student's overview shows their latest sent note"
  - "Guest teachers see why it needs a saved account; 0032 unapplied says so"

acceptance_criteria:
  - "week-round.test.tsx: worst first; Send on WhatsApp opens wa.me with the edited text and records it; Skip records a skip; a sent note shows as sent"
@end
```
