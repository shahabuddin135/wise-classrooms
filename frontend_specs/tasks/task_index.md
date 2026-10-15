# Frontend TASKS — Index (HOT)

> Global task registry and the SINGLE SOURCE OF TRUTH for status. Individual
> task files carry no status. All tasks visible from the start. Frontend tasks
> consume the backend contract (never invent endpoints). Status: todo | in-progress | done.

```slc
@block INDEX task_index
priority: critical
intent: "Global frontend task registry — all tasks visible; router to individual task files"
scope: global
depends_on: none
failure_if_skipped: true

content:
  total_tasks: 32
  total_estimate: 1530

  phases:
    - { phase: 0, name: "Foundations", dir: "phases/phase-0/", tasks: 4, estimate: 195 }
    - { phase: 1, name: "Auth UI", dir: "phases/phase-1/", tasks: 4, estimate: 120 }
    - { phase: 2, name: "Portal Shell & Dashboard", dir: "phases/phase-2/", tasks: 5, estimate: 240 }
    - { phase: 3, name: "Content Sections", dir: "phases/phase-3/", tasks: 3, estimate: 135 }
    - { phase: 4, name: "Assignments & Submissions UI", dir: "phases/phase-4/", tasks: 5, estimate: 300 }
    - { phase: 5, name: "Gamification UI", dir: "phases/phase-5/", tasks: 3, estimate: 120 }
    - { phase: 6, name: "Admin & Owner UI", dir: "phases/phase-6/", tasks: 5, estimate: 255 }
    - { phase: 7, name: "Polish", dir: "phases/phase-7/", tasks: 5, estimate: 405 }
    - { phase: 17, name: "Attendance + overview navigation", dir: "phases/phase-17/", tasks: 2, estimate: 240 }
    - { phase: 18, name: "Open doors: guests", dir: "phases/phase-18/", tasks: 1, estimate: 180 }
    - { phase: 19, name: "Fees", dir: "phases/phase-19/", tasks: 1, estimate: 300 }
    - { phase: 20, name: "The weekly round", dir: "phases/phase-20/", tasks: 1, estimate: 240 }
    - { phase: 21, name: "The front door", dir: "phases/phase-21/", tasks: 1, estimate: 300 }

  all_tasks:
    # Phase 0 — Foundations
    - { id: FE-P0-01, status: done, file: "phases/phase-0/FE-P0-01_design_tokens.md", title: "Design tokens (light theme, accent, contrast, reduced-motion) + shadcn/ui" }
    - { id: FE-P0-02, status: done, file: "phases/phase-0/FE-P0-02_shared_components_states.md", title: "Shared components + all states + StatusPill/SafeExternalLink/SanitizedMarkdown" }
    - { id: FE-P0-03, status: done, file: "phases/phase-0/FE-P0-03_app_shell.md", title: "App shell: layouts, providers, route map, session guards" }
    - { id: FE-P0-04, status: done, file: "phases/phase-0/FE-P0-04_api_client.md", title: "API/server-action client + Zod + contract error mapping" }
    # Phase 1 — Auth UI
    - { id: FE-P1-01, status: done, file: "phases/phase-1/FE-P1-01_signup.md", title: "Signup + verification notice" }
    - { id: FE-P1-02, status: done, file: "phases/phase-1/FE-P1-02_login_guards.md", title: "Login + session guards + verify banner" }
    - { id: FE-P1-03, status: done, file: "phases/phase-1/FE-P1-03_password_reset.md", title: "Forgot/reset password" }
    - { id: FE-P1-04, status: done, file: "phases/phase-1/FE-P1-04_profile_reauth.md", title: "Profile + reauth dialog" }
    # Phase 2 — Portal Shell
    - { id: FE-P2-01, status: done, file: "phases/phase-2/FE-P2-01_portal_header.md", title: "Portal header (brand hierarchy) + Share" }
    - { id: FE-P2-02, status: done, file: "phases/phase-2/FE-P2-02_section_nav.md", title: "Sticky section navigator (desktop + mobile)" }
    - { id: FE-P2-03, status: done, file: "phases/phase-2/FE-P2-03_portal_page.md", title: "Portal page RSC + visibility gating + Home section" }
    - { id: FE-P2-04, status: done, file: "phases/phase-2/FE-P2-04_create_portal.md", title: "Create portal wizard + slug check" }
    - { id: FE-P2-05, status: done, file: "phases/phase-2/FE-P2-05_join_flow.md", title: "Join flow (open/code) + membership states" }
    # Phase 3 — Content
    - { id: FE-P3-01, status: done, file: "phases/phase-3/FE-P3-01_announcements.md", title: "Announcements section (pinned-first, importance)" }
    - { id: FE-P3-02, status: done, file: "phases/phase-3/FE-P3-02_resources.md", title: "Resources section (categories, featured, safe links)" }
    - { id: FE-P3-03, status: done, file: "phases/phase-3/FE-P3-03_media.md", title: "Media gallery + accessible viewer (allowlisted embeds)" }
    # Phase 4 — Assignments
    - { id: FE-P4-01, status: done, file: "phases/phase-4/FE-P4-01_assignment_list.md", title: "Assignment list + filters + search + status cards" }
    - { id: FE-P4-02, status: done, file: "phases/phase-4/FE-P4-02_submission_form.md", title: "Assignment detail + submission form + signed upload" }
    - { id: FE-P4-03, status: done, file: "phases/phase-4/FE-P4-03_submission_history.md", title: "Submission success + history + resubmit" }
    - { id: FE-P4-04, status: done, file: "phases/phase-4/FE-P4-04_admin_review.md", title: "Admin review queue + review action + signed file view" }
    - { id: FE-P4-05, status: done, file: "phases/phase-4/FE-P4-05_resubmit_keeps_files.md", title: "Several screenshots per version; a new version keeps the last one's files; submit again without a reload" }
    # Phase 5 — Gamification
    - { id: FE-P5-01, status: done, file: "phases/phase-5/FE-P5-01_progress_badges.md", title: "Progress/level UI + badge shelf + explainers" }
    - { id: FE-P5-02, status: done, file: "phases/phase-5/FE-P5-02_leaderboard.md", title: "Leaderboard (privacy + name mode)" }
    - { id: FE-P5-03, status: done, file: "phases/phase-5/FE-P5-03_celebrations.md", title: "Celebrations + reduced-motion + live-region announcements" }
    # Phase 6 — Admin & Owner
    - { id: FE-P6-01, status: done, file: "phases/phase-6/FE-P6-01_edit_mode.md", title: "Edit Mode framework + content editors (reorder, autosave)" }
    - { id: FE-P6-02, status: done, file: "phases/phase-6/FE-P6-02_owner_settings.md", title: "Owner settings + lifecycle (transfer/delete/purge via reauth, export)" }
    - { id: FE-P6-03, status: done, file: "phases/phase-6/FE-P6-03_member_management.md", title: "Member management (list/roles/suspend/invite/code)" }
    - { id: FE-P6-04, status: done, file: "phases/phase-6/FE-P6-04_custom_badges_xp.md", title: "Custom badges + XP adjust/reversal" }
    - { id: FE-P6-05, status: done, file: "phases/phase-6/FE-P6-05_audit_notifications.md", title: "Audit log viewer + notification center" }
    # Phase 7 — Polish
    - { id: FE-P7-01, status: done, file: "phases/phase-7/FE-P7-01_onboarding.md", title: "Onboarding (checklist/welcome/tour/tooltips/empty states)" }
    - { id: FE-P7-02, status: done, file: "phases/phase-7/FE-P7-02_accessibility.md", title: "Accessibility pass to WCAG 2.2 AA" }
    - { id: FE-P7-03, status: done, file: "phases/phase-7/FE-P7-03_responsive_perf.md", title: "Responsive + performance polish" }
    - { id: FE-P7-04, status: done, file: "phases/phase-7/FE-P7-04_tests_e2e.md", title: "Component + a11y tests + E2E viewer/student flow" }
    - { id: FE-P7-05, status: done, file: "phases/phase-7/FE-P7-05_palette.md", title: "Six colour roles instead of a hue per kind; plain panels; grey sidebar icons (MEMORY D40)" }
    # Phase 16 - Agent classroom tools (built inside BE-P16-01, extended per task)
    - { id: FE-P16-01, status: done, file: "phases/phase-16/FE-P16-01_proposal_card.md", title: "Approval card in the agent page: summary, warnings, approve/cancel, result states, phone layout" }
    - { id: FE-P16-02, status: done, file: "phases/phase-16/FE-P16-02_card_full_text_and_rows.md", title: "Card: full proposed text one click away, a row per bulk item, component tests, browser check" }
    # Phase 17 - Attendance + overview navigation
    - { id: FE-P17-01, status: done, file: "phases/phase-17/FE-P17-01_overview_navigation.md", title: "Classes grid (overview + Classes layout), pick-up strip, welcome that folds away, In class now" }
    - { id: FE-P17-02, status: done, file: "phases/phase-17/FE-P17-02_attendance_ui.md", title: "Check-in card and the teacher's register on the class page; attendance and streak on the overview" }
    # Phase 18 - Open doors
    - { id: FE-P18-01, status: done, file: "phases/phase-18/FE-P18-01_guest_entry_and_save.md", title: "/start, guest paths on sign-in/join/invite, Guest pill and save sheet, sign-out warning, Guest tags" }
    # Phase 19 - Fees
    - { id: FE-P19-01, status: done, file: "phases/phase-19/FE-P19-01_fees_ui.md", title: "Teacher month board and settings, student 'I've paid' with screenshot, receipts, overview strip cards" }
    # Phase 20 - The weekly round
    - { id: FE-P20-01, status: done, file: "phases/phase-20/FE-P20-01_this_week.md", title: "This week page: ranked students, editable notes, WhatsApp/copy/skip, family links; student's latest note on the overview" }
    # Phase 21 - The front door
    - { id: FE-P21-01, status: done, file: "phases/phase-21/FE-P21-01_front_door.md", title: "Landing page around the weekly note, /me dashboard, recommendations in the pick-up strip" }
@end
```
