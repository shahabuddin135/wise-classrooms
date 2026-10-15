```slc
@block TASK BE-P8-01
priority: high
intent: "Remove the broken scheduler UI and actions without losing class data"
scope: phase-8
depends_on: none

content:
  removes:
    - "src/app/p/[slug]/manage/schedule-panel.tsx (scheduler panel, weekly generator, class settings dialog)"
    - "src/lib/actions/schedule.ts and src/lib/validation/schedule.ts (their only consumer was the panel)"
    - "The Manage hub Classes tab and its schedule fetch"
  keeps:
    - "The class_sessions table and every row in it — P11 rebuilds scheduling on top of it"
    - "ClassCountdown on the portal page, the read layer it uses, and src/lib/class-schedule.ts"
    - "scripts/seed-classes.mjs, until P11 recurring series supersede it"
  acceptance:
    - "No import of a removed module remains; typecheck, tests and build pass"
@end
```
