# Backend CONTRACT — Agent tools: framework (WARM)

> Conventions every agent tool follows, the approval route, and the index of
> every agent tool. Details live in the domain files named in `tool_index.files`.

```slc
@block CONTRACT agent_tools_api
priority: critical
intent: "Shared conventions for propose_* tools, the approve/cancel route, and the index of every agent tool"
scope: phase-16
depends_on: [arch/agent_actions.agent_actions_module, arch/agent_context.agent_context_module, SECURITY.security]

content:
  tool_conventions:
    naming: "propose_<thing> with an op field for anything that changes the classroom; plain verbs for reads"
    audience: "teacher tools are registered only when role is owner or admin"
    ids: "uuids taken from an earlier read tool's result; validated as uuid; must belong to this portal"
    dates: "{ date: 'YYYY-MM-DD', time: 'HH:MM' } in the classroom's zone. Never ISO, never an offset"
    shifts: "{ days?: int -60..60, hours?: int -48..48 } for relative moves"
    text: "Markdown allowed where the UI allows it (instructions, announcement body); lengths as the action's schema"
    result_to_model:
      proposed: "{ proposed: true, proposal_id, summary: string[], warnings: string[] }"
      refused: "{ refused: true, why: string, suggestion?: string }"
      note: "the model is told the change has NOT happened yet and must say so"
    result_to_browser: "data-proposal part { proposal_id, tool, title, summary, warnings, notifies, targets, token, expires_at }"

  endpoints:
    - id: AGT-00
      op: "Approve or cancel a proposal"
      method: "POST /api/assistant/actions"
      auth: "session + active owner/admin of payload.portal_id"
      request: "{ token: string, decision: 'approve' | 'cancel' }"
      response_ok: "200 { outcome: 'done' | 'cancelled', message: string, links: { label, href }[], results?: { title, ok, message }[] }"
      errors:
        - "400 BAD_TOKEN: malformed or bad signature"
        - "401 UNAUTHENTICATED"
        - "403 FORBIDDEN: not the proposing user, or no longer a teacher here"
        - "409 ALREADY_USED: approved or cancelled before"
        - "410 EXPIRED: older than 15 minutes; ask the agent again"
        - "422 VALIDATION_ERROR: the action refused it now (e.g. a submission arrived since)"
        - "429 RATE_LIMITED"
      side_effects: "the executor's server action (its own audit, notifications, revalidation) + audit 'agent.<tool>'"
      notes: "cancel also consumes the id, so a proposal cannot be approved in another tab after it was cancelled"

  approved_context:
    source: "audit_logs where actor = user, portal = portal, action like 'agent.%', last 30 minutes, newest 10"
    injected_as: "a short list in the server context block of the latest message (arch/agent_context)"
    never: "the browser's claim that something was approved"

  tool_index:
    everyone_reads: [search_course, get_course_outline, list_classes, get_class, list_assignments, get_assignment, list_announcements, get_my_progress, list_lessons, get_lesson, list_materials]
    student_only_reads: [get_my_feedback, review_my_quiz]
    teacher_reads: [list_class_series, get_assignment_stats]
    teacher_proposals:
      propose_assignment: "AGT-01 create, 02 update, 03 publish/unpublish/close/reopen/archive, 04 delete (guarded), 27 add_link/remove_attachment"
      propose_due_dates: "AGT-05"
      propose_move_to_class: "AGT-15"
      propose_class: "AGT-06 create, 07 update, 08 move, 09 cancel/restore, 10 delete"
      propose_classes_bulk: "AGT-28 cancel/restore/shift"
      propose_series: "AGT-12 create, 13 update, 14 end"
      propose_announcement: "AGT-16..19"
      propose_resource: "AGT-20..22"
      propose_media: "AGT-24 add_video/add_image/update/status/delete"
      propose_course_module: "AGT-25"
      propose_lesson: "AGT-26"
    files: "work: agent_tools_work.md; schedule: agent_tools_schedule.md; content: agent_tools_content.md; course: agent_tools_course.md; students: agent_tools_student.md"
    grouping: "one tool per thing with an op field, to keep the prefix small (arch/agent_context)"
@end
```
