# Backend CONTRACT — Submissions API (WARM)

```slc
@block CONTRACT submissions_api
priority: critical
intent: "Submit, resubmit, review, feedback, and private file access"
scope: file
depends_on: [arch/assignments.assignments_module, arch/gamification.gamification_module, arch/storage.storage_module, SECURITY.security]

content:
  endpoints:
    - id: SUB-01
      op: "Submit assignment"
      method: "POST /api/portals/:id/assignments/:asgnId/submit"
      auth: "session + active student member"
      rate_limited: true
      request: "{ text_response?, url_response?, file_upload_ids?: [storage refs from SUB-07] }"
      response: "201 { submission, version }"
      errors: [403 not_member, 409 closed_or_disallowed, 422 VALIDATION_ERROR, 429 RATE_LIMITED]
      notes: "Server validates against submission_config, sets trusted submitted_at, increments current_version, status→submitted. Late computed server-side."

    - id: SUB-02
      op: "Resubmit"
      method: "POST /api/portals/:id/assignments/:asgnId/resubmit"
      auth: "session + owning student"
      rate_limited: true
      request: "{ text_response?, url_response?, file_upload_ids?, keep_file_ids? }"
      response: "201 { submission, version }"
      errors: [409 resubmission_not_allowed, "409 last version changed (a keep id is not in the current version)", "422 too many files (kept + new over max_files)"]
      notes: "Adds a new submission_version; prior versions + feedback preserved (D4). keep_file_ids carries files of the caller's current version into the new one: own key, kind still allowed, object still stored; not inspected again and never deleted on refusal (MEMORY D41)."

    - id: SUB-03
      op: "Get my submission + history"
      method: "GET /api/portals/:id/assignments/:asgnId/submission"
      auth: "session + owning student"
      response: "200 { submission, versions:[...], feedback:[...] }"

    - id: SUB-04
      op: "List submissions (review queue)"
      method: "GET /api/portals/:id/assignments/:asgnId/submissions"
      auth: "session + admin/owner"
      request: "query: { status? }"
      response: "200 { submissions: [{ submission, student_display, latest_version }] }"

    - id: SUB-05
      op: "Review submission"
      method: "POST /api/portals/:id/submissions/:subId/review"
      auth: "session + admin/owner"
      request: "{ decision: 'approve'|'request_changes'|'reject'|'comment', message, bonus_xp?, bonus_reason? }"
      response: "200 { submission, feedback, xp_applied?: bool, badges_awarded?: [...] }"
      errors: [403 FORBIDDEN, 422 bonus_reason_required]
      side_effects: >
        approve: award_xp(idempotency_key='assignment_approved:{subId}') → evaluate_badges →
        notification submission_approved; bonus_xp (5-25) requires bonus_reason → xp_event approved_bonus;
        request_changes/reject → notification changes_requested; audit assignment.reviewed.

    - id: SUB-06
      op: "List feedback thread"
      method: "GET /api/portals/:id/submissions/:subId/feedback"
      auth: "session + owning student OR admin/owner"
      response: "200 { feedback: [...] }"
      notes: "Private feedback never visible to other students (D privacy)."

    - id: SUB-07
      op: "Request upload target (private)"
      method: "POST /api/portals/:id/uploads/submission"
      auth: "session + active student member"
      rate_limited: true
      request: "{ assignment_id, files: [{ name, size_bytes, mime }] }"
      response: "200 { uploads: [{ upload_url, storage_path, file_ref }] }  # short-lived signed upload"
      errors: [422 file_rejected (size/ext/mime/count), 403 not_member]
      notes: "Server validates size/ext/mime/count, generates safe keys; browser never chooses the path."

    - id: SUB-08
      op: "Get signed download URL for a submission file"
      method: "GET /api/portals/:id/submissions/:subId/files/:fileId/url"
      auth: "session + owning student OR admin/owner of portal"
      response: "200 { signed_url, expires_at }  # short TTL"
      errors: [403 FORBIDDEN, 404 NOT_FOUND]
      notes: "Authorization checked before minting; raw storage path never exposed."
@end
```
