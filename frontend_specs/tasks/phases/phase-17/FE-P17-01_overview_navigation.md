```slc
@block TASK FE-P17-01
priority: high
intent: "Make the overview a place you leave quickly, in the right direction"
scope: phase-17
depends_on: [arch/portal_dashboard.portal_dashboard_module]
estimate: 150

content:
  - "ClassGrid (components/schedule/class-grid.tsx): class cards with number, date, phase and what is attached. Used by the overview and by a new Grid layout on the Classes page; CLASS_PHASE lives there so the list and the grid cannot drift"
  - "The overview shows the live/next classes first, filled out with the most recent ones held"
  - "PickUpRow: a swipeable strip of next actions from getPickUp (live class, work sent back, work due, next unfinished lesson, review queue), capped at six"
  - "RecordVisit/readRecentVisits: the last pages visited in a classroom, in localStorage only, added in front of the strip as 'Where you left off'"
  - "ClassWelcome: the cover image becomes a greeting that folds away after ~2.6s, once per visit per classroom (sessionStorage), skipped under prefers-reduced-motion"
  - "OnlineNow: 'In class now' back on the overview — server-rendered, refreshed every 30s from GET /api/presence?slug=, paused in a background tab; students named by the classroom's privacy mode, teachers in full"

acceptance_criteria:
  - "overview.test.tsx: the welcome greets once and folds; the strip orders server items and prepends the last page without repeating it; presence counts others not yourself, survives a failed refresh"
  - "class-grid.test.tsx: phases, numbering, cancelled reason, hidden label, attached counts"
@end
```
