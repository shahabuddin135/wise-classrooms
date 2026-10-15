```slc
@block TASK BE-P17-01
priority: critical
intent: "Record who came to each online class, in a way a parent could be shown"
scope: phase-17
depends_on: [contract/attendance_api.attendance_api]
estimate: 180

content:
  - "Migration 0029: attendance_status and attendance_source enums, class_attendance, xp_events.class_session_id, the 'class_attended' XP type"
  - "attendance_check_in / attendance_mark / attendance_mark_many as SECURITY DEFINER; the table gets a select policy only"
  - "sync_attendance_xp: 5 present, 3 late, net against what this class already paid, so present → absent → present pays once"
  - "src/lib/data/attendance.ts: register, own attendance, turn-up rates, pure attendanceStreak"
  - "src/lib/actions/attendance.ts: checkInAction, markAttendanceAction (audited); both map the database's refusals to sentences a student or teacher can act on"
  - "Every read answers empty (or null) while 0029 is unapplied, so the app runs unchanged until the owner applies it"

acceptance_criteria:
  - "attendance-window.test.ts: the window opens 15 before and closes 30 after, late after 10, shut for a cancelled class; the streak skips an unmarked class and an excused one, and breaks on an absence"
  - "A student cannot mark another student, a past class, or themselves twice for XP"
  - "tsc, lint and the suite green"
@end
```
