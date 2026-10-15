```slc
@block TASK BE-P20-01
priority: critical
intent: "Facts per student per week, a ranked list, a drafted note, and a record of what went home"
scope: phase-20
depends_on: [contract/weekly_round_api.weekly_round_api]
estimate: 360

content:
  - "Migration 0032: weekly_notes and family_links (select-only RLS), weekly_note_save, family_link_create, family_link_revoke, family_report"
  - "src/lib/week/window.ts: the last 7 days and the week's Monday, in the classroom's timezone"
  - "src/lib/week/triage.ts: score, concerns, good news; ranked worst first (pure)"
  - "src/lib/week/note.ts: the family note (pure): numbers, one next step, fee if overdue, link, teacher's name"
  - "src/lib/data/week.ts: getWeekRound (signals from attendance, work, quizzes, last seen, fees, past notes) and getMyLatestNote"
  - "src/lib/actions/week.ts: saveWeeklyNoteAction, createFamilyLinkAction, revokeFamilyLinkAction (saved accounts only, audited)"
  - "/r/[token]: the family report page"

acceptance_criteria:
  - "0032 in PGlite: a student never sees a skipped note or a classmate's; guests and students cannot save notes or make links; one row per week; family_report gives one student's facts for a live hash and null for a revoked, unknown or malformed one"
  - "triage.test.ts and note.test.ts: ordering, reasons in words, the next step chosen by what is missing, no em dashes, length cap"
  - "week actions test: guests refused; the token is never sent to the database, only its hash"
@end
```
