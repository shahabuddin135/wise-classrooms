# Backend PLAN — Phase 21: The front door

> What people meet first now says what the product is (MEMORY D45): a landing
> page about the one feature, a dashboard at /me that shows what is next across
> every classroom, and a pick-up strip that recommends the next useful step
> instead of a cover image. Approved by the owner 2026-10-10.

```slc
@block PLAN phase_21
priority: high
intent: "Someone who has never heard of Wise Classroom understands it in ten seconds and can start in one"
scope: global
depends_on: [plan/phase_20_weekly_round.phase_20, plan/phase_18_open_doors.phase_18]

content:
  delivers:
    - id: landing
      what: "/ rewritten around the weekly note: who it is for, the note itself (drafted by the real draftNote), why it works with sourced numbers, how it works in three steps, what is included, an honest comparison with Google Classroom, FAQ, and one call to action repeated: try it free, no sign-up (/start)"
      how:
        - "Mobile first; the call to action is above the fold on a 360px phone"
        - "Hero images through Cloudinary f_auto,q_auto with a width per screen, so a cheap phone downloads a fraction of the PNG"
        - "Every claim about research or Google Classroom links to its source"
    - id: dashboard
      what: "/me becomes a dashboard: 'Up next' across every classroom (live or next class, work due, fees due, notes to send), then the classrooms as cards with their next class"
      how: ["One read per classroom, in parallel, capped at 12 classrooms; a classroom that fails to load still shows its card"]
    - id: recommendations
      what: "The pick-up strip recommends the next useful step for a new teacher (schedule the first class, share the join link, set the fee, send this week's notes) and tells a student when check-in is open"
      how: ["Derived from data the overview already reads; never more than six cards; recommendations come after anything urgent"]

  deliberately_not:
    - "No pricing section: the owner has not set prices"
    - "No testimonials: there are none yet, and invented ones would be dishonest"
  done_when: "The landing page reads well at 360px and 1440px, light and dark; /me shows what is next; new-teacher recommendations appear and disappear as their condition is met; tsc, lint and the suite green"
@end
```
