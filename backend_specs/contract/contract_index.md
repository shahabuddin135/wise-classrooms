# Backend CONTRACT — Index (HOT)

> Authoritative API surface for Wise Portals. Frontend CONTRACT mirrors this
> exactly and may not invent endpoints. Load a domain file only when a task's
> `depends_on` points into it. Operations are implemented as Next.js server
> actions or route handlers; "method + path" is the logical HTTP shape.

```slc
@block INDEX contract_index
priority: critical
intent: "Backend API domain router + shared conventions"
scope: file
depends_on: none

read_order:
  - contract/auth_api.auth_api
  - contract/portals_api.portals_api
  - contract/members_api.members_api
  - contract/announcements_api.announcements_api
  - contract/assignments_api.assignments_api
  - contract/submissions_api.submissions_api
  - contract/resources_api.resources_api
  - contract/media_api.media_api
  - contract/gamification_api.gamification_api
  - contract/audit_api.audit_api
  - contract/agent_tools_api.agent_tools_api
  - contract/attendance_api.attendance_api
  - contract/guest_api.guest_api
  - contract/fees_api.fees_api
  - contract/weekly_round_api.weekly_round_api
  - contract/agent_tools_work.agent_tools_work
  - contract/agent_tools_content.agent_tools_content
  - contract/agent_tools_course.agent_tools_course
  - contract/agent_tools_student.agent_tools_student
  - contract/agent_tools_schedule.agent_tools_schedule
failure_if_skipped: false

content:
  domains:
    - file: "contract/auth_api.md"
      prefix: "AUTH"
      summary: "signup, login, verify, password reset, session, profile."
    - file: "contract/portals_api.md"
      prefix: "PORTAL"
      summary: "create/read/update portal, settings, slug check, soft-delete/restore/purge, transfer, export."
    - file: "contract/members_api.md"
      prefix: "MEMBER"
      summary: "join (open/code), invite, accept, role change, suspend, leave, class-code regenerate."
    - file: "contract/announcements_api.md"
      prefix: "ANN"
      summary: "announcement CRUD, publish, pin, archive."
    - file: "contract/assignments_api.md"
      prefix: "ASGN"
      summary: "assignment CRUD, attachments, publish/close/archive."
    - file: "contract/submissions_api.md"
      prefix: "SUB"
      summary: "submit, resubmit, list, review (approve/request-changes/reject), feedback, signed file access."
    - file: "contract/resources_api.md"
      prefix: "RES"
      summary: "resource CRUD, publish, feature, reorder."
    - file: "contract/media_api.md"
      prefix: "MEDIA"
      summary: "media CRUD, allowlisted embed validation, upload, reorder."
    - file: "contract/gamification_api.md"
      prefix: "GAME"
      summary: "XP summary, level, badges CRUD, badge award (server), leaderboard."
    - file: "contract/audit_api.md"
      prefix: "AUDIT"
      summary: "audit log read, notifications list/read, account deletion."
    - file: "contract/agent_tools_api.md"
      prefix: "AGT"
      summary: "P16 framework: propose_* conventions, approve/cancel route (AGT-00), tool index."
    - file: "contract/agent_tools_work.md"
      prefix: "AGT"
      summary: "propose_assignment, propose_due_dates, propose_move_to_class, get_assignment_stats."
    - file: "contract/agent_tools_content.md"
      prefix: "AGT"
      summary: "propose_announcement, propose_resource, propose_media (videos)."
    - file: "contract/agent_tools_course.md"
      prefix: "AGT"
      summary: "propose_course_module, propose_lesson."
    - file: "contract/attendance_api.md"
      prefix: "ATT"
      summary: "P17 attendance: student check-in window, the teacher's register, XP and streak rules."
    - file: "contract/guest_api.md"
      prefix: "GUEST"
      summary: "P18 guests: start without an email, save the account in place, what guests may not do, purging stale guests."
    - file: "contract/fees_api.md"
      prefix: "FEE"
      summary: "P19 fees: plan, per-student fee, billing a period, record/claim/decide payments, waive or cancel a due, receipts."
    - file: "contract/weekly_round_api.md"
      prefix: "WEEK"
      summary: "P20 weekly round: save a sent/skipped note, family links (create, revoke), the public family report."
    - file: "contract/agent_tools_student.md"
      prefix: "STU"
      summary: "Student study reads: lessons, open work, own feedback, own quiz review, materials."
    - file: "contract/agent_tools_schedule.md"
      prefix: "AGT"
      summary: "propose_class, propose_classes_bulk, list_class_series, propose_series."
  conventions:
    auth: "Every mutation verifies Supabase session server-side; role derived from portal_members, never from the request body."
    validation: "Requests validated with shared Zod schemas; on failure return 422 VALIDATION_ERROR with field errors."
    errors:
      - "401 UNAUTHENTICATED — no valid session"
      - "403 FORBIDDEN — authenticated but lacks role/permission"
      - "404 NOT_FOUND — resource absent or not visible to caller"
      - "409 CONFLICT — uniqueness/state conflict (e.g. slug taken, already submitted)"
      - "422 VALIDATION_ERROR — schema/field validation failed"
      - "429 RATE_LIMITED — throttled"
      - "500 SERVER_ERROR — unexpected"
    tenancy: "Every portal-scoped op resolves portal by slug/id then verifies membership + role before acting."
    rate_limited: "AUTH login/signup/reset, MEMBER join/accept, SUB submit + file upload."
    ids: "Response ids are uuids; timestamps ISO8601 UTC."
@end
```
