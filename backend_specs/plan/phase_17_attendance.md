# Backend PLAN — Phase 17: Attendance and the overview that leads somewhere

> Attendance is not a checkbox feature: it is the signal that makes a weekly
> truth about a student possible ("came to 3 of 4, handed in 2 of 5"). It lands
> before the triage board (P18) for that reason. Approved by the owner,
> 2026-10-09; decisions in MEMORY D42 and D43.

```slc
@block PLAN phase_17
priority: high
intent: "Know who came to each online class, and make the overview point at the next thing to do"
scope: global
depends_on: [release_2_roadmap.release_2_roadmap]

content:
  why:
    - "A parent's question is 'is my child turning up and improving'. The portal could answer the second half and not the first."
    - "The overview's best strip was a cover image that said nothing, and the classes themselves were reachable only through a side page."

  delivers:
    - id: attendance
      what: "class_attendance (migration 0029): one row per student per class, status present/late/absent/excused, source self or teacher"
      how:
        - "The student taps 'I'm here' while the class is on: open from 15 minutes before to 30 minutes after it ends, late after 10 minutes in"
        - "The teacher's register fills itself with whoever tapped in; the teacher marks the rest and may overrule any of it"
        - "Every write goes through SECURITY DEFINER functions (attendance_check_in, attendance_mark, attendance_mark_many) — the table has a select policy and nothing else, so the window, the roles and the XP cannot be bypassed by calling the API directly"
        - "XP joins the existing ledger: 5 present, 3 late, reversed if a mark changes, idempotent per class and student"
        - "Streak = classes attended in a row; a class with no register taken, or an excused absence, is skipped rather than counted against the student"
    - id: overview
      what: "The overview becomes a place you leave quickly, in the right direction"
      how:
        - "Classes grid on the overview and as a layout on the Classes page, sharing one phase table so the two cannot drift"
        - "'Pick up where you left off': live class, work sent back, work due, the next unfinished lesson, the review queue — derived from data the classroom already holds, capped at six"
        - "The page last visited is added in front of those by the browser, from localStorage: a trail of what a student read is not the server's business"
        - "The cover image becomes a welcome that folds away once per visit (D43), freeing the strip it used to occupy"
        - "'In class now' is back on the overview, refreshed every 30 seconds, students named by the classroom's privacy mode (D15)"

  deliberately_not:
    - "No automatic attendance from presence: the portal being open is not the same as being in the call, and a register that lies is worse than none"
    - "No attendance table for the agent to write to yet — it reads attendance in P18, it does not mark it"

  done_when: "0029 applied; a student taps in and a teacher's register overrules it; XP and streak move with the marks; tsc, lint and the suite green"
@end
```
