# Backend TASKS — Index (HOT)

> Global task registry and the SINGLE SOURCE OF TRUTH for status. Individual
> task files carry no status. All tasks are visible from the start (not locked
> by phase). Status values: todo | in-progress | done.

```slc
@block INDEX task_index
priority: critical
intent: "Global backend task registry — all tasks visible; router to individual task files"
scope: global
depends_on: none
failure_if_skipped: true

content:
  total_tasks: 62
  total_estimate: 4065

  phases:
    - { phase: 0, name: "Foundations", dir: "phases/phase-0/", tasks: 6, estimate: 300 }
    - { phase: 1, name: "Auth & Profiles", dir: "phases/phase-1/", tasks: 6, estimate: 195 }
    - { phase: 2, name: "Portals & Membership", dir: "phases/phase-2/", tasks: 9, estimate: 405 }
    - { phase: 3, name: "Content", dir: "phases/phase-3/", tasks: 4, estimate: 180 }
    - { phase: 4, name: "Assignments & Submissions", dir: "phases/phase-4/", tasks: 7, estimate: 360 }
    - { phase: 5, name: "Gamification", dir: "phases/phase-5/", tasks: 8, estimate: 360 }
    - { phase: 6, name: "Admin, Audit & Notifications", dir: "phases/phase-6/", tasks: 5, estimate: 180 }
    - { phase: 7, name: "Hardening", dir: "phases/phase-7/", tasks: 7, estimate: 465 }
    - { phase: 8, name: "Cleanup + Class Containers (R2)", dir: "phases/phase-8/", tasks: 6, estimate: 420 }
    - { phase: 16, name: "Agent classroom and study tools", dir: "phases/phase-16/", tasks: 11, estimate: 1680 }
    - { phase: 17, name: "Attendance + overview navigation", dir: "phases/phase-17/", tasks: 1, estimate: 180 }
    - { phase: 18, name: "Open doors: the name + guests", dir: "phases/phase-18/", tasks: 2, estimate: 300 }
    - { phase: 19, name: "Fees", dir: "phases/phase-19/", tasks: 1, estimate: 300 }
    - { phase: 20, name: "The weekly round", dir: "phases/phase-20/", tasks: 1, estimate: 360 }

  all_tasks:
    # Phase 0 — Foundations
    - { id: BE-P0-01, status: done, file: "phases/phase-0/BE-P0-01_scaffold_nextjs.md", title: "Scaffold Next.js (App Router, TS strict) + Tailwind + shadcn/ui" }
    - { id: BE-P0-02, status: done, file: "phases/phase-0/BE-P0-02_supabase_clients.md", title: "Supabase project + env + typed DB clients (anon/server split)" }
    - { id: BE-P0-03, status: done, file: "phases/phase-0/BE-P0-03_base_migration.md", title: "Base migration: enums, profiles, portals, portal_members + indexes" }
    - { id: BE-P0-04, status: done, file: "phases/phase-0/BE-P0-04_rls_baseline.md", title: "RLS baseline: enable + default-deny + membership SQL helpers" }
    - { id: BE-P0-05, status: done, file: "phases/phase-0/BE-P0-05_shared_schemas_permissions.md", title: "Shared Zod schemas + reusable permission helpers" }
    - { id: BE-P0-06, status: done, file: "phases/phase-0/BE-P0-06_storage_buckets.md", title: "Storage buckets (public/private) + storage policies" }
    # Phase 1 — Auth & Profiles
    - { id: BE-P1-01, status: done, file: "phases/phase-1/BE-P1-01_signup_verification.md", title: "Signup + email verification" }
    - { id: BE-P1-02, status: done, file: "phases/phase-1/BE-P1-02_login_session.md", title: "Login + session + signout" }
    - { id: BE-P1-03, status: done, file: "phases/phase-1/BE-P1-03_password_reset.md", title: "Password reset request + confirm" }
    - { id: BE-P1-04, status: done, file: "phases/phase-1/BE-P1-04_profile.md", title: "Profile create-on-first-login + get/update" }
    - { id: BE-P1-05, status: done, file: "phases/phase-1/BE-P1-05_reauth.md", title: "Reauthenticate endpoint for high-risk actions" }
    - { id: BE-P1-06, status: done, file: "phases/phase-1/BE-P1-06_google_signin.md", title: "Optional Google sign-in" }
    # Phase 2 — Portals & Membership
    - { id: BE-P2-01, status: done, file: "phases/phase-2/BE-P2-01_create_portal.md", title: "Create portal + slug check + owner membership" }
    - { id: BE-P2-02, status: done, file: "phases/phase-2/BE-P2-02_get_portal_visibility.md", title: "Get portal by slug (visibility gating) + list my portals" }
    - { id: BE-P2-03, status: done, file: "phases/phase-2/BE-P2-03_update_settings.md", title: "Update presentation + owner-only settings" }
    - { id: BE-P2-04, status: done, file: "phases/phase-2/BE-P2-04_join_code.md", title: "Join (open/code) + regenerate code (rate-limited)" }
    - { id: BE-P2-05, status: done, file: "phases/phase-2/BE-P2-05_invitations.md", title: "Invitations create + accept" }
    - { id: BE-P2-06, status: done, file: "phases/phase-2/BE-P2-06_member_management.md", title: "Member list, role change, suspend, leave, nickname" }
    - { id: BE-P2-07, status: done, file: "phases/phase-2/BE-P2-07_ownership_transfer.md", title: "Ownership transfer (reauth + atomic swap)" }
    - { id: BE-P2-08, status: done, file: "phases/phase-2/BE-P2-08_delete_lifecycle.md", title: "Soft-delete / restore / purge + export" }
    - { id: BE-P2-09, status: done, file: "phases/phase-2/BE-P2-09_portal_rls.md", title: "Portal + membership RLS policies" }
    # Phase 3 — Content
    - { id: BE-P3-01, status: done, file: "phases/phase-3/BE-P3-01_announcements.md", title: "Announcements migration + CRUD + publish/pin/archive" }
    - { id: BE-P3-02, status: done, file: "phases/phase-3/BE-P3-02_resources.md", title: "Resources migration + CRUD + feature/reorder + signed download" }
    - { id: BE-P3-03, status: done, file: "phases/phase-3/BE-P3-03_media.md", title: "Media migration + CRUD + allowlisted embeds + reorder" }
    - { id: BE-P3-04, status: done, file: "phases/phase-3/BE-P3-04_content_rls.md", title: "Content RLS (published visibility + admin writes)" }
    # Phase 4 — Assignments & Submissions
    - { id: BE-P4-01, status: done, file: "phases/phase-4/BE-P4-01_assignments_crud.md", title: "Assignments + attachments migration + CRUD + lifecycle" }
    - { id: BE-P4-02, status: done, file: "phases/phase-4/BE-P4-02_submissions_schema.md", title: "Submissions/versions/files/feedback migration + constraints" }
    - { id: BE-P4-03, status: done, file: "phases/phase-4/BE-P4-03_upload_target.md", title: "Private upload target + validation" }
    - { id: BE-P4-04, status: done, file: "phases/phase-4/BE-P4-04_submit_resubmit.md", title: "Submit + resubmit (server timestamp + version history)" }
    - { id: BE-P4-05, status: done, file: "phases/phase-4/BE-P4-05_review_queue.md", title: "Review queue + review action (XP hook)" }
    - { id: BE-P4-06, status: done, file: "phases/phase-4/BE-P4-06_signed_file_access.md", title: "Signed submission file access with authorization" }
    - { id: BE-P4-07, status: done, file: "phases/phase-4/BE-P4-07_submissions_rls.md", title: "Assignments/submissions RLS" }
    # Phase 5 — Gamification
    - { id: BE-P5-01, status: done, file: "phases/phase-5/BE-P5-01_gamification_schema.md", title: "xp_events + badges + user_badges + aggregate migration + constraints" }
    - { id: BE-P5-02, status: done, file: "phases/phase-5/BE-P5-02_award_xp.md", title: "award_xp fn (idempotent) + level_for_xp curve" }
    - { id: BE-P5-03, status: done, file: "phases/phase-5/BE-P5-03_evaluate_badges.md", title: "evaluate_badges fn (default rules, idempotent)" }
    - { id: BE-P5-04, status: done, file: "phases/phase-5/BE-P5-04_approval_wiring.md", title: "Wire approval → award_xp + evaluate_badges + notifications" }
    - { id: BE-P5-05, status: done, file: "phases/phase-5/BE-P5-05_progress_read.md", title: "Progress + badges read endpoints" }
    - { id: BE-P5-06, status: done, file: "phases/phase-5/BE-P5-06_leaderboard.md", title: "Leaderboard weekly/all-time (privacy + name mode)" }
    - { id: BE-P5-07, status: done, file: "phases/phase-5/BE-P5-07_custom_badges_xp_adjust.md", title: "Custom badge CRUD + XP adjust/reversal" }
    - { id: BE-P5-08, status: done, file: "phases/phase-5/BE-P5-08_gamification_rls_seed.md", title: "Gamification RLS + seed default badge templates" }
    # Phase 6 — Admin, Audit, Notifications
    - { id: BE-P6-01, status: done, file: "phases/phase-6/BE-P6-01_audit_log.md", title: "audit_logs migration + append helper wired to actions" }
    - { id: BE-P6-02, status: done, file: "phases/phase-6/BE-P6-02_notifications.md", title: "Notifications migration + create-on-event + list/read" }
    - { id: BE-P6-03, status: done, file: "phases/phase-6/BE-P6-03_audit_read.md", title: "Audit log read (owner/admin gating)" }
    - { id: BE-P6-04, status: done, file: "phases/phase-6/BE-P6-04_account_deletion.md", title: "Account deletion (owned-portal guard + reauth)" }
    - { id: BE-P6-05, status: done, file: "phases/phase-6/BE-P6-05_audit_notifications_rls.md", title: "Audit/notifications RLS" }
    # Phase 7 — Hardening
    - { id: BE-P7-01, status: done, file: "phases/phase-7/BE-P7-01_rate_limiting.md", title: "Rate limiting across sensitive endpoints" }
    - { id: BE-P7-02, status: done, file: "phases/phase-7/BE-P7-02_input_hardening.md", title: "Input hardening pass (sanitize, MIME/size/count, redirect, mass-assign)" }
    - { id: BE-P7-03, status: done, file: "phases/phase-7/BE-P7-03_rls_authz_tests.md", title: "RLS + authorization test suite" }
    - { id: BE-P7-04, status: done, file: "phases/phase-7/BE-P7-04_gamification_tests.md", title: "Gamification test suite (dup XP/badge, leaderboard calc)" }
    - { id: BE-P7-05, status: done, file: "phases/phase-7/BE-P7-05_seed_demo.md", title: "Seed script: AI Summer Camp — Batch 4 demo portal" }
    - { id: BE-P7-06, status: done, file: "phases/phase-7/BE-P7-06_docs_readme.md", title: "README + setup/migrations/seed/deploy/RLS/file docs" }
    - { id: BE-P7-07, status: done, file: "phases/phase-7/BE-P7-07_e2e_backend.md", title: "E2E backend happy path test" }
    # Phase 8 - Cleanup + Class Containers (Release 2; roadmap in plan/release_2_roadmap.md)
    # P9-P14 get task files when each phase starts, so no task describes work a later phase has since changed.
    - { id: BE-P8-01, status: done, file: "phases/phase-8/BE-P8-01_remove_broken_scheduler.md", title: "Remove scheduler panel, weekly generator, schedule actions; keep class_sessions data + countdown" }
    - { id: BE-P8-02, status: done, file: "phases/phase-8/BE-P8-02_class_content_migration.md", title: "0021: class_session_id + composite same-portal FK + SET NULL (col) on delete" }
    - { id: BE-P8-03, status: done, file: "phases/phase-8/BE-P8-03_class_scoped_reads_actions.md", title: "ClassScope on list queries + getClassWithContent + setContentClassAction" }
    - { id: BE-P8-04, status: done, file: "phases/phase-8/BE-P8-04_integrity_verification.md", title: "Apply 0001-0021 in Postgres; prove cross-portal rejection + detach-on-delete" }
    - { id: BE-P8-05, status: done, file: "phases/phase-8/BE-P8-05_audit_security_fixes.md", title: "Audit fixes S1-S4: submission file-key binding (+0022), open redirect, poke-count leak, dead unauthenticated action" }
    - { id: BE-P8-06, status: done, file: "phases/phase-8/BE-P8-06_audit_performance_fixes.md", title: "Audit fixes P1-P2: request-cached identity/portal/profile; heartbeat off the server-action queue" }
    # Phase 9 - Speed, caching, class pages
    - { id: BE-P9-01, status: done, file: "phases/phase-9/BE-P9-01_ui_foundation.md", title: "Tailwind v4 + shadcn/ui on the blue theme; Hugeicons adapter; section art removed; zone-explicit dates" }
    - { id: BE-P9-02, status: done, file: "phases/phase-9/BE-P9-02_shell_and_pages.md", title: "Sidebar shell + breadcrumbs; page per section and per class; account shell; inline admin editing" }
    - { id: BE-P9-03, status: done, file: "phases/phase-9/BE-P9-03_caching_and_optimistic_ui.md", title: "Revalidate inside actions; router cache; optimistic rows; parallel review writes" }
    - { id: BE-P9-04, status: done, file: "phases/phase-9/BE-P9-04_audit_round_two.md", title: "Audit S5-S9: owner-only co-teacher tokens (0022), security headers, http-only links, notification routes, member guards" }
    - { id: BE-P9-05, status: done, file: "phases/phase-9/BE-P9-05_tours_and_visual_qa.md", title: "Role-aware guided tours; browser QA as teacher/student/visitor, light/dark/mobile" }
    # Phase 10 - Secure submission formats
    - { id: BE-P10-01, status: done, file: "phases/phase-10/BE-P10-01_secure_submission_formats.md", title: "pdf/docx/md/txt/images verified from stored bytes (zip-bomb, macro, script, traversal defences); attachment-only serving; safe Markdown preview" }
    - { id: BE-P10-02, status: done, file: "phases/phase-10/BE-P10-02_resubmit_keeps_files.md", title: "keep_file_ids: a new version keeps checked files from the latest one (MEMORY D41)" }
    # Phase 11 - Smart scheduler + calendar
    - { id: BE-P11-01, status: done, file: "phases/phase-11/BE-P11-01_scheduler_calendar_live.md", title: "0023 class_series + DST-correct recurrence, safe series edits, move/cancel with history, viewer-zone calendar, Realtime updates" }
    # Phase 12 - Search
    - { id: BE-P12-01, status: done, file: "phases/phase-12/BE-P12-01_search.md", title: "0024 search_documents (triggers, FTS + trigram, RLS mirror, private writer) + GET /api/search + Ctrl K palette with preview, cache, history" }
    # Phase 13 - Course catalogue
    - { id: BE-P13-01, status: done, file: "phases/phase-13/BE-P13-01_course_catalogue.md", title: "0025 course_modules + class links + module search; Markdown outline importer; Course page with teacher editing (content pending from owner)" }
    # Phase 14 - Course assistant
    - { id: BE-P14-01, status: done, file: "phases/phase-14/BE-P14-01_course_assistant.md", title: "Claude (Anthropic SDK) + AI SDK UI protocol + AI Elements panel; RLS-scoped live-data tools; untrusted-history stripping; needs the owner's API key" }
    # Phase 16 - Agent classroom and study tools (plan/phase_16_agent_tools.md). Approved by the owner (MEMORY D37, D38).
    - { id: BE-P16-01, status: done, file: "phases/phase-16/BE-P16-01_context_and_budget.md", title: "Role prompts, server context block, compact results, repeat guard, history budget; budget + stability tests" }
    - { id: BE-P16-02, status: done, file: "phases/phase-16/BE-P16-02_framework_and_create_assignment.md", title: "Signed single-use proposals, approve/cancel route, card, live harness; propose_assignment create end to end" }
    - { id: BE-P16-03, status: done, file: "phases/phase-16/BE-P16-03_student_tools.md", title: "STU-01..06: lessons, open work, own feedback, own quiz review, materials" }
    - { id: BE-P16-04, status: done, file: "phases/phase-16/BE-P16-04_assignment_tools.md", title: "propose_assignment rest, safe delete, bulk due dates, link attachments, stats" }
    - { id: BE-P16-05, status: done, file: "phases/phase-16/BE-P16-05_class_tools.md", title: "propose_class ops + propose_classes_bulk" }
    - { id: BE-P16-06, status: done, file: "phases/phase-16/BE-P16-06_series_tools.md", title: "list_class_series + propose_series with planner previews" }
    - { id: BE-P16-07, status: done, file: "phases/phase-16/BE-P16-07_organise_and_announcements.md", title: "propose_move_to_class + propose_announcement" }
    - { id: BE-P16-08, status: done, file: "phases/phase-16/BE-P16-08_resources_and_media.md", title: "propose_resource (links) + propose_media (videos, image links)" }
    - { id: BE-P16-09, status: done, file: "phases/phase-16/BE-P16-09_course_and_lessons.md", title: "propose_course_module + propose_lesson" }
    - { id: BE-P16-10, status: done, file: "phases/phase-16/BE-P16-10_security_pass_and_docs.md", title: "Student/cross-classroom/removed-teacher/injection/budget proofs; README" }
    - { id: BE-P16-11, status: done, file: "phases/phase-16/BE-P16-11_card_details_and_class_counts.md", title: "Card full text (never signed), failed bulk rows kept, attached-work count on teachers' list_classes" }
    # Phase 17 - Attendance (plan/phase_17_attendance.md). Approved by the owner 2026-10-09 (MEMORY D42, D43).
    - { id: BE-P17-01, status: done, file: "phases/phase-17/BE-P17-01_attendance.md", title: "0029 class_attendance + check-in/mark functions, XP and streak; reads degrade until it is applied" }
    # Phase 18 - Open doors (plan/phase_18_open_doors.md). Approved by the owner 2026-10-10 (MEMORY D45-D48).
    - { id: BE-P18-01, status: done, file: "phases/phase-18/BE-P18-01_name.md", title: "Wise Classroom everywhere a person looks; /classrooms/new with /portals/new redirecting" }
    - { id: BE-P18-02, status: done, file: "phases/phase-18/BE-P18-02_guests.md", title: "0030 guests: profile trigger fix, is_guest, one-classroom limit, purge_stale_guests; participant and saved-account guards; guest actions" }
    # Phase 19 - Fees (plan/phase_19_fees.md). Approved by the owner 2026-10-10 (MEMORY D47).
    - { id: BE-P19-01, status: done, file: "phases/phase-19/BE-P19-01_fees_backend.md", title: "0031 fees: plans, dues, payments, receipts through SECURITY DEFINER functions; money and period helpers; data, actions, notifications" }
    # Phase 20 - The weekly round (plan/phase_20_weekly_round.md). Approved by the owner 2026-10-10 (MEMORY D45).
    - { id: BE-P20-01, status: done, file: "phases/phase-20/BE-P20-01_weekly_round.md", title: "0032 weekly_notes + family_links + family_report; window, triage and note; data, actions, /r/[token]" }
@end
```
