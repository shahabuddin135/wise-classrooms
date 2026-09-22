# Backend CONTRACT — Agent tools: assignments and organising (WARM)

```slc
@block CONTRACT agent_tools_work
priority: critical
intent: "propose_assignment (ops), propose_due_dates, propose_move_to_class, get_assignment_stats"
scope: phase-16
depends_on: [contract/agent_tools_api.agent_tools_api, contract/assignments_api.assignments_api]

content:
  tools:
    - name: propose_assignment
      fields: "op, assignment_id?, title?, summary?, instructions? (Markdown), due_date?, due_time?, clear_due?, points?, xp?, class_id? ('none' = whole classroom), submit_as?: (text|url|file)[], file_types?: string[], late_policy?, resubmission_policy?, publish?, link_url?, link_title?, attachment_id?"
      ops:
        - op: create        # AGT-01
          needs: "title"
          preview: "title, class or whole classroom, due in zone, XP, what students hand in; draft unless publish"
          warns: "due in the past; publish -> 'N students get a notification and an email'"
          executes: createAssignmentAction
        - op: update        # AGT-02
          needs: "assignment_id + at least one changed field"
          preview: "before -> after, changed fields only"
          warns: "published -> assignment-updated email"
          executes: updateAssignmentAction
        - op: "publish | unpublish"   # AGT-03
          executes: setAssignmentPublishAction
        - op: "close | reopen | archive"   # AGT-03
          executes: "setAssignmentStatusAction (reopen = published)"
        - op: delete        # AGT-04
          guard: "0 submissions, checked at propose AND at approve"
          refuses: "'N students have handed in work; deleting erases it.' suggestion: archive"
          executes: deleteAssignmentAction
        - op: add_link      # AGT-27
          needs: "assignment_id, link_url (http/https)"
          executes: "addAttachmentAction { type: link }"
        - op: remove_attachment   # AGT-27
          needs: "assignment_id, attachment_id"
          executes: removeAttachmentAction

    - name: propose_due_dates     # AGT-05
      fields: "assignment_ids? (1..20), class_id?, shift_days?, shift_hours?, set_date?, set_time?"
      preview: "one row per assignment: old due -> new due"
      warns: "any new due in the past; each published one emails its students"
      refuses: "nothing selected; more than 20; both a shift and a set"
      executes: "updateAssignmentAction per item; per-item outcome"

    - name: propose_move_to_class   # AGT-15
      fields: "items: { kind: assignment|resource|media, id }[] (1..20), class_id ('none' = whole classroom)"
      preview: "each title: from -> to"
      executes: "setContentClassAction per item"

    - name: get_assignment_stats    # AGT-29, read
      fields: "assignment_id"
      returns: "counts only: handed in, waiting for review, needs changes, approved, not handed in (of N students)"
      why_counts: "names stay on the review page, where the teacher already works with them"

  reads_changed:    # AGT-23
    list_assignments: "id for teachers; drafts and a submission count for teachers; only_open filter (STU-03)"
    get_assignment: "attachments (id, title) and submission count for teachers"
@end
```
