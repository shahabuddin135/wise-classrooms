```slc
@block TASK BE-P11-01
priority: high
intent: "A class schedule teachers can set once and adjust safely, that every student sees correctly in their own time and that updates while it's open"
scope: phase-11
depends_on: BE-P10-01

content:
  recurrence:
    source: "src/lib/schedule/recurrence.ts (pure; recurrence.test.ts)"
    rule: "RRULE subset: FREQ=WEEKLY (BYDAY, INTERVAL) or DAILY, ending by UNTIL date or COUNT; anything else refused"
    zones: "Wall-clock time fixed in the series' IANA zone; each occurrence converted separately, so DST never shifts local time. Spring-forward gap lands just after; the repeated fall-back hour takes its first occurrence"
    cap: "200 classes per series"
    proof: "Reproduces the real Voyagers term (Sat+Sun 20:00 UTC, 5 Sep–18 Dec = 30 classes); London BST→GMT and New York gap/overlap cases"

  database:
    migration: "0023_class_series.sql"
    table: "class_series (rrule, start_date, start_time, duration, timezone, https-only meet_url), RLS = same as classes"
    sessions: "series_id (composite FK to the same portal, ON DELETE SET NULL on the column), series_slot, detached"
    realtime: "class_sessions added to supabase_realtime, guarded so the migration applies anywhere and re-runs safely"
    verified: "PGlite: cross-portal series attach refused, bad rrule/meet_url refused, deleting a series keeps its classes and their work, member/outsider/student/other-owner RLS; publication guard idempotent"

  editing_model:
    series_update: "src/lib/schedule/series-plan.ts (pure; series-plan.test.ts): only future, scheduled, non-detached classes follow a new rule; re-timed in order, extra times inserted, surplus deleted unless work is attached (then kept + detached); classes on the old series link follow the new one"
    move: "Changing a class's time needs a reason, keeps the original slot in moved_from, resets reminder bookkeeping, detaches it from its series and notifies students; moving it back undoes the move"
    cancel_restore: "Cancel keeps the slot with its reason; restore returns it to moved-or-scheduled, keeping history"
    delete: "Class rows only; attached assignments/resources/media return to the whole classroom (0021)"

  bug_fixed:
    issue: "A moved class (status rescheduled) had its own phase, so it could never become 'next', never appear in the countdown and its Join button never opened"
    fix: "Moved classes follow the clock at their new time; wasMoved() drives the 'moved from' note and ignores hand-entered moved_from values equal to the start time"

  surfaces:
    classes_page: "List (upcoming/past/all) or month calendar; teachers get Add class ▾ (one class, repeating classes with a live 'N classes · Every Sat and Sun at 20:00' preview, schedule settings), a ··· menu per class, and a series panel (edit future / end with or without removing future classes)"
    class_page: "Same ··· menu in the header"
    calendar: "src/components/schedule/class-calendar.tsx — Monday-first month grid laid out in the viewer's zone (server/hydration pass uses the classroom zone); chips on desktop, dots + day list on phones; teachers add a class from any day"
    live: "src/components/schedule/schedule-live.tsx in the portal layout for members: Realtime postgres_changes on this portal's classes → batched router.refresh(); also refreshes a tab that was hidden for over a minute"
    settings: "Classroom time zone, when Join opens, usual meeting link"

  pre_migration_behaviour: "Everything except repeating series works before 0023: one-off add/move/cancel/restore/delete, calendar, settings. Creating a series explains that migration 0023 is needed. Live push needs 0023; the focus refresh works regardless."

  verification:
    unit: "recurrence (11), series planner (6), class-schedule incl. moved-class phases (26)"
    end_to_end: "Browser against a production build in Asia/Karachi: add class (stored as the right UTC instant, appears in place), move needs a reason and records moved_from, student sees move + reason, cancel/restore keep history, students notified, series preview correct, series refused with a clear 0023 message, calendar in viewer zone on desktop and mobile, delete, no page errors"
@end
```
