# Backend ARCH — Assignments Module (WARM)

```slc
@block ARCH assignments_module
priority: critical
intent: "Assignments, submissions, versions, files, feedback, and review state machine"
scope: file
depends_on: [arch/portals.portals_module, arch/storage.storage_module, arch/gamification.gamification_module, SECURITY.security]

content:
  data_model:
    assignments:
      - id: "uuid pk"
      - portal_id: "uuid not null FK portals.id"
      - title: "text not null"
      - summary: "text nullable"
      - instructions: "text nullable  # sanitized markdown"
      - due_at: "timestamptz nullable"
      - points: "int nullable"
      - xp_reward: "int not null default 0"
      - badge_reward_id: "uuid nullable FK badges.id"
      - submission_config: "jsonb not null  # {types:[text|url|file|multi], max_files, allowed_ext, max_bytes}"
      - late_policy: "enum(block, allow, allow_marked) not null default 'allow_marked'"
      - resubmission_policy: "enum(disallow, until_due, until_approved, always) not null default 'until_approved'"
      - early_deadline_at: "timestamptz nullable  # for Early Bird badge (default 24h before due_at)"
      - status: "enum(draft, published, closed, archived) not null default 'draft'"
      - created_by: "uuid not null FK profiles.id"
      - updated_by: "uuid nullable FK profiles.id"
      - published_at: "timestamptz nullable"
      - created_at: "timestamptz not null default now()"
      - updated_at: "timestamptz not null default now()"
    assignment_attachments:
      - id: "uuid pk"
      - assignment_id: "uuid not null FK assignments.id"
      - type: "enum(file, link)"
      - title: "text nullable"
      - url_or_storage_path: "text not null"
      - created_at: "timestamptz not null default now()"
    submissions:
      - id: "uuid pk"
      - portal_id: "uuid not null FK portals.id"
      - assignment_id: "uuid not null FK assignments.id"
      - student_id: "uuid not null FK profiles.id"
      - current_version: "int not null default 0"
      - status: "enum(draft, submitted, under_review, needs_changes, approved, rejected) not null default 'draft'"
      - submitted_at: "timestamptz nullable  # trusted server timestamp"
      - reviewed_at: "timestamptz nullable"
      - reviewed_by: "uuid nullable FK profiles.id"
      - created_at: "timestamptz not null default now()"
      - updated_at: "timestamptz not null default now()"
      - unique: "(assignment_id, student_id) — one submission record per student per assignment; versions carry history"
    submission_versions:
      - id: "uuid pk"
      - submission_id: "uuid not null FK submissions.id"
      - version_number: "int not null"
      - text_response: "text nullable"
      - url_response: "text nullable"
      - submitted_at: "timestamptz not null default now()"
      - created_at: "timestamptz not null default now()"
      - unique: "(submission_id, version_number)"
    submission_files:
      - id: "uuid pk"
      - submission_version_id: "uuid not null FK submission_versions.id"
      - storage_path: "text not null  # private bucket, generated key"
      - original_name: "text not null"
      - mime_type: "text not null"
      - size_bytes: "bigint not null"
      - created_at: "timestamptz not null default now()"
    submission_feedback:
      - id: "uuid pk"
      - submission_id: "uuid not null FK submissions.id"
      - author_id: "uuid not null FK profiles.id"
      - message: "text not null"
      - decision: "enum(comment, approve, request_changes, reject) not null"
      - created_at: "timestamptz not null default now()"
  state_machine:
    student: "draft → submitted (server timestamp). Resubmission per resubmission_policy: needs_changes → submitted (new version)."
    admin: "submitted → under_review → (approved | needs_changes | rejected). approve triggers XP award (idempotent) + badge evaluation."
    display_states: "Student cards show: Not started, Submitted, Under review, Approved, Needs changes, Late, Closed (color+icon+text)."
  flows:
    submit: "verify member+published+not closed → validate submission_config server-side → upload files to private storage → create version (current_version+1) → set status submitted + submitted_at."
    review: "admin adds submission_feedback + sets status; on approve, call award_xp(idempotency_key = 'assignment_approved:{submission_id}') so the same assignment XP is never granted twice."
    bonus_xp: "optional manual bonus (5-25) with required reason → xp_event(event_type=approved_bonus)."
  boundaries:
    - "Students read/write only their own submissions; admins of the portal read all + write review fields only."
    - "XP amount + timestamps are server-trusted; never from client."
    - "Late computed from due_at vs submitted_at server-side."
  rls:
    - "assignments: published readable per portal visibility; drafts admin/owner only; writes admin/owner only."
    - "submissions/versions/files/feedback: student sees own; admin/owner of portal sees all in portal; students cannot set review fields."
  used_by:
    - "gamification (approval → xp_events, badges)."
@end
```
