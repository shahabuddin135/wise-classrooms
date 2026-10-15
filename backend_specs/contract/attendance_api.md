# Backend CONTRACT — Attendance API (HOT)

```slc
@block CONTRACT attendance_api
priority: high
intent: "Who came to each online class, recorded so the record is worth something"
scope: file
depends_on: [plan/phase_17_attendance.phase_17]

content:
  table: "class_attendance (portal_id, class_session_id, user_id, status, source, note, marked_by, marked_at) — unique per class and student; composite FK (portal_id, class_session_id) so a class from another portal cannot be attached"
  rls: "select: own row, or any row of a classroom you teach. No insert/update/delete policy at all — every write goes through the functions below."

  operations:
    - id: ATT-01
      op: "Student checks in"
      fn: "attendance_check_in(p_class uuid) -> class_attendance"
      auth: "active member of the class's portal"
      rules:
        - "Open from 15 minutes before the class until 30 minutes after it ends"
        - "More than 10 minutes after the start is recorded as 'late', not 'present'"
        - "Refuses a cancelled or unpublished class"
        - "Never overwrites a teacher's mark: the existing row is returned unchanged"
      errors: [UNAUTHENTICATED, NOT_FOUND, NOT_MEMBER, CLASS_CANCELLED, TOO_EARLY, TOO_LATE]
      xp: "5 present / 3 late, once per class and student"

    - id: ATT-02
      op: "Teacher marks one student"
      fn: "attendance_mark(p_class uuid, p_user uuid, p_status attendance_status, p_note text) -> class_attendance"
      auth: "admin or owner of the class's portal"
      rules:
        - "Overrides a self check-in and records source 'teacher'"
        - "The student must be an active member of the classroom"
        - "Changing a mark moves the XP with it (award, then reverse), idempotently"
      errors: [UNAUTHENTICATED, NOT_FOUND, FORBIDDEN, NOT_MEMBER]

    - id: ATT-03
      op: "Teacher saves the register"
      fn: "attendance_mark_many(p_class uuid, p_marks jsonb) -> integer"
      request: "[{ user_id, status, note? }, ...] — at most 300"
      auth: "admin or owner (each row goes through ATT-02)"
      errors: [INVALID_MARKS, TOO_MANY]
      audit: "attendance.marked on the class, with how many rows"

  reads:
    - "getClassRegister(portalId, classId): every active student with their mark; null while migration 0029 is unapplied, so the page can say so instead of showing an empty register"
    - "getMyAttendance(portalId, classOrder): a student's own marks, totals and streak"
    - "getAttendanceRates(portalId, nameMode): turn-up rate per student, for the roster and the weekly triage (P18)"

  streak: "Classes attended in a row counting back from the newest. A class with no register taken is skipped, and so is an excused absence; only an absence breaks it."
@end
```
