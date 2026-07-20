# Backend CONTRACT — Assignments API (WARM)

```slc
@block CONTRACT assignments_api
priority: critical
intent: "Assignment CRUD, attachments, lifecycle"
scope: file
depends_on: [arch/assignments.assignments_module, arch/portals.portals_module, SECURITY.security]

content:
  endpoints:
    - id: ASGN-01
      op: "List assignments"
      method: "GET /api/portals/:id/assignments"
      auth: "optional (viewers/students get published; admins get all)"
      request: "query: { filter?: active|completed|needs_changes|closed, q? }"
      response: "200 { assignments: [{ ...assignment, my_submission_status? }] }"
      notes: "my_submission_status present only for authenticated members."

    - id: ASGN-02
      op: "Get assignment"
      method: "GET /api/portals/:id/assignments/:asgnId"
      auth: "optional (published) / admin (drafts)"
      response: "200 { assignment, attachments, my_submission? }"
      errors: [404 NOT_FOUND, 403 draft_forbidden]

    - id: ASGN-03
      op: "Create assignment"
      method: "POST /api/portals/:id/assignments"
      auth: "session + admin/owner"
      request: "{ title, summary?, instructions?, due_at?, points?, xp_reward, badge_reward_id?, submission_config, late_policy?, resubmission_policy?, early_deadline_at?, status? }"
      response: "201 { assignment }"
      errors: [403 FORBIDDEN, 422 VALIDATION_ERROR]

    - id: ASGN-04
      op: "Update assignment"
      method: "PATCH /api/portals/:id/assignments/:asgnId"
      auth: "session + admin/owner"
      request: "{ ...editable fields }"
      response: "200 { assignment }"
      side_effects: "updated_by = caller."

    - id: ASGN-05
      op: "Publish assignment"
      method: "POST /api/portals/:id/assignments/:asgnId/publish"
      auth: "session + admin/owner"
      request: "{ publish: bool }"
      response: "200 { assignment }"
      side_effects: "published_at set; notification new_assignment to members; audit content.published."

    - id: ASGN-06
      op: "Close / reopen assignment"
      method: "POST /api/portals/:id/assignments/:asgnId/close"
      auth: "session + admin/owner"
      request: "{ closed: bool }"
      response: "200 { assignment }"

    - id: ASGN-07
      op: "Archive assignment"
      method: "POST /api/portals/:id/assignments/:asgnId/archive"
      auth: "session + admin/owner"
      response: "200 { assignment }"

    - id: ASGN-08
      op: "Add attachment"
      method: "POST /api/portals/:id/assignments/:asgnId/attachments"
      auth: "session + admin/owner"
      request: "{ type: 'file'|'link', title?, file_upload? | url? }"
      response: "201 { attachment }"

    - id: ASGN-09
      op: "Remove attachment"
      method: "DELETE /api/portals/:id/assignments/:asgnId/attachments/:attId"
      auth: "session + admin/owner"
      response: "200 { ok: true }"

    - id: ASGN-10
      op: "Delete / duplicate assignment"
      method: "DELETE .../assignments/:asgnId | POST .../assignments/:asgnId/duplicate"
      auth: "session + admin/owner"
      response: "200 { ok } | 201 { assignment }"
      side_effects: "delete audits content.deleted; duplicate clones as draft."
@end
```
