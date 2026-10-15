# Backend PLAN — Phase 20: The weekly round

> The one feature (MEMORY D45, sharpening D44): every week, every family gets
> one honest message about their child, drafted by the classroom from what it
> already knows and approved by the teacher in one pass. Research and sources in
> plan/phase_18_open_doors.md. Approved by the owner 2026-10-10.

## The loop

```
attendance (P17) ─┐
work + quizzes ───┼─► signals per student ─► ranked list + reasons ─► drafted note ─► teacher edits ─► WhatsApp (wa.me) / copy / skip
fees (P19) ───────┤                                                                                        │
last seen ────────┘                                                                    weekly_notes row ◄──┘
                                                         student sees the sent note ◄──┤
                                              family link (/r/{token}) shows the record ◄┘
```

```slc
@block PLAN phase_20
priority: critical
intent: "Every family hears the truth about their child every week, in two minutes of the teacher's time"
scope: global
depends_on: [plan/phase_19_fees.phase_19, plan/phase_17_attendance.phase_17]

content:
  why:
    - "Weekly information to parents is the cheapest intervention with randomised evidence: 28% fewer course failures and 12% more attendance (Bergman and Chan); one sentence a week cut failure 41% (Kraft and Rogers)"
    - "Google Classroom flags at-risk students to teachers only; reaching the family is the part nobody does"
    - "The measure from D44: families who have not heard from the teacher in 14 days, driven to zero"

  delivers:
    - id: signals
      what: "src/lib/week/signals.ts: the week window in the classroom's timezone (last 7 days, keyed by the Monday of the current week) and per-student facts from tables that already exist"
      how:
        - "Classes held in the window and the student's attendance; work due in the window and what was handed in; work still missing from the last 4 weeks; quiz passes and fails; days since last seen; the fee state for the current period; days since the last note"
    - id: triage
      what: "src/lib/week/triage.ts (pure): a score, concerns and good news in plain words, ranked so the students who need the teacher come first"
    - id: note
      what: "src/lib/week/note.ts (pure): a short note to the family in plain English with one next step (the thing to improve, per Kraft and Rogers), the fee if overdue, and the family link"
      how: ["No em dashes, under 700 characters, the teacher's name at the end", "The teacher edits it before it goes"]
    - id: record
      what: "Migration 0032 weekly_notes: one row per student per week (sent or skipped, channel, the text, a snapshot of the numbers). Written only through weekly_note_save; students read their own sent notes"
    - id: family
      what: "Migration 0032 family_links + family_report(token): a private link per student, stored as a SHA-256 hash, revocable; the report is assembled by one SECURITY DEFINER function so the public page needs no service key"
      how:
        - "Shows first name, classroom, the last 8 classes' attendance, recent work and whether it was handed in, quiz passes, open fees and the last 4 notes. Nothing about any other student"
        - "/r/{token}: no login, noindex, private no-store; rate-limited per IP"
    - id: ui
      what: "Teacher page /p/{slug}/week ('This week', Manage group); the student's latest note on their overview"

  deliberately_not:
    - "No automatic sending: the teacher reads every note; the app never messages a family on its own"
    - "No WhatsApp Business API and no phone numbers stored: the teacher's own WhatsApp picks the chat"
    - "No AI in the loop yet: the draft is a template over facts, so it is never wrong about a number; the course agent can polish wording later"
    - "Guests cannot send family notes or make family links (D46)"

  done_when: "0032 verified in PGlite (roles, guests, one row per week, students see only sent notes, family_report returns one student's facts for a live token and nothing for a revoked or wrong one); triage and note unit-tested; the page lists students worst first with a note each; tsc, lint and the suite green"
@end
```
