# Wise Portals — MEMORY

> Numbered decision log (D1, D2, ...). Each decision has a date, rationale, and
> `{ROLE}` placeholders only — never real names. Update this whenever a technical
> decision is made or corrected. Stale MEMORY causes future sessions to drift.
> If any file conflicts with MEMORY, MEMORY wins.

## DECISIONS

Authoritative machine-readable log is the `MEMORY memory` block below. Summary:
D1 stack (Next.js + Supabase) · D2 tenancy (portal_id + RLS) · D3 XP ledger ·
D4 submission versions · D5 per-portal roles · D6 one-owner DB constraint ·
D7 hashed join codes · D8 private storage + signed URLs · D9 two-step delete ·
D10 server-side levels/badges · D11 one-page dashboard · D12 no private prefetch ·
D13 allowlisted embeds · D14 lightweight notifications · D15 leaderboard privacy ·
D16 class-code format · D17 Early Bird offset · D18 structure reconciliation ·
**D19 class schedule as one table** · **D20 derived roadmap phases** ·
**D21 ntfy push (extends D14)** · **D22 multi-provider embeds (extends D13)** ·
D23 notification routing · **D24 push reverted to in-app only** ·
**D25 dashboard design system** · **D26 settings split + gated deletion** ·
**D27 Release 2 scope unlock** · **D28 classes as content containers** ·
**D29 R2 dependency order**.

## ASSUMPTIONS

- Class code is a short human-readable secret; owners regenerate it (see D16).
- "Weekly" leaderboard = the current calendar week in the portal's effective
  timezone (UTC for the first release unless a portal timezone is added later).
- Email delivery (verification, invitations, reset) is handled by Supabase Auth's
  built-in email; a custom transactional provider is out of first-release scope.

## DO NOT CHANGE

- Spec files live at the **project root** (not nested under `spec/`) — see D18.
- `task_index.md` is the ONLY source of task status; task files carry none.
- XP/badge awards are server-only and idempotent; never client-writable.
- Exactly one active owner per portal; frontend never invents endpoints.
- No real names/emails/keys/IPs in any spec file — `{PLACEHOLDER}` only.

```slc
@block MEMORY memory
priority: critical
intent: "Authoritative decision log for Wise Portals"
scope: global
depends_on: none

content:
  decisions:
    - id: D1
      date: 2026-07-19
      decision: "Use Next.js App Router + Supabase (Postgres, Auth, Storage, RLS) with no separate backend."
      by: "{DEV_LEAD}"
      rationale: "Requirement mandates this stack; a dedicated backend is disallowed unless safety requires it. Server actions/route handlers cover all mutations."

    - id: D2
      date: 2026-07-19
      decision: "Multi-tenancy via a portal_id column on every portal-owned table + RLS policies keyed on active portal membership."
      by: "{DEV_LEAD}"
      rationale: "Strongest isolation with least surface area; one portal's rows are unreachable through another portal's IDs."

    - id: D3
      date: 2026-07-19
      decision: "XP is an append-only ledger (xp_events) with a unique idempotency_key; leaderboard totals derive from it (server-maintained aggregate allowed for read speed)."
      by: "{BACKEND_DEV}"
      rationale: "Prevents client tampering and double-awards; supports auditable reversals; keeps leaderboard queries cheap."

    - id: D4
      date: 2026-07-19
      decision: "Submissions use a submissions row + append-only submission_versions; resubmission adds a new version and never erases history/feedback."
      by: "{BACKEND_DEV}"
      rationale: "Requirement demands preserved history; reviewers keep context across resubmissions."

    - id: D5
      date: 2026-07-19
      decision: "Roles are stored per-portal in portal_members(role: owner|admin|student, status: invited|active|suspended). A user may hold a different role in each portal."
      by: "{DEV_LEAD}"
      rationale: "Membership is portal-scoped; global roles would break isolation."

    - id: D6
      date: 2026-07-19
      decision: "Exactly one active owner per portal enforced by a partial unique index (portal_id where role=owner and status=active) plus transfer logic that swaps atomically."
      by: "{BACKEND_DEV}"
      rationale: "Database-safe guarantee independent of app code."

    - id: D7
      date: 2026-07-19
      decision: "Join codes are stored hashed (join_code_hash), never plaintext; regenerable by owner/admin; join endpoints are rate-limited."
      by: "{DEV_LEAD}"
      rationale: "Protects against brute force and leakage of a reusable secret."

    - id: D8
      date: 2026-07-19
      decision: "Submission files and other private assets live in a private Supabase Storage bucket under {portal_id}/{user_id}/... keys; access only via short-lived signed URLs minted after server authorization."
      by: "{BACKEND_DEV}"
      rationale: "Requirement: private files, no browser-generated paths, no leaked storage paths."

    - id: D9
      date: 2026-07-19
      decision: "Portal deletion is soft (deleted_at) first; permanent purge is a separate owner-only action requiring recent re-authentication."
      by: "{OWNER}"
      rationale: "Requirement mandates two-step destructive flow; prevents accidental data loss."

    - id: D10
      date: 2026-07-19
      decision: "Level thresholds and badge rules are computed by a shared server-side function; badge awards are idempotent via user_badges uniqueness (portal_id,user_id,badge_id)."
      by: "{BACKEND_DEV}"
      rationale: "Predictable curve, no duplicate awards, testable in isolation."

    - id: D11
      date: 2026-07-19
      decision: "The everyday experience is one responsive page at /p/[portalSlug] with anchored/filtered sections; auth, portal creation, settings, and owner admin use separate protected routes/dialogs."
      by: "{FRONTEND_DEV}"
      rationale: "Requirement: single-page classroom dashboard; keep heavy admin off the hot path."

    - id: D12
      date: 2026-07-19
      decision: "Public/unlisted portal content is server-rendered; private portal data is never fetched before access is verified server-side."
      by: "{FRONTEND_DEV}"
      rationale: "Performance + security: no private data leaks to unauthorized viewers."

    - id: D13
      date: 2026-07-19
      decision: "Media embeds restricted to an allowlist (e.g. YouTube) parsed to a video id; no raw iframe HTML from users."
      by: "{DEV_LEAD}"
      rationale: "Prevents XSS/iframe injection."

    - id: D14
      date: 2026-07-19
      decision: "Notifications are lightweight in-app records for the first release; email limited to account + invitation actions."
      by: "{DEV_LEAD}"
      rationale: "Requirement scopes notifications small; avoids building a large system prematurely."

    - id: D15
      date: 2026-07-19
      decision: "Leaderboard display honors owner privacy settings (visibility + name mode: full / first+initial / nickname) and never shows email addresses."
      by: "{OWNER}"
      rationale: "Data-privacy requirement for minors."

    - id: D16
      date: 2026-07-19
      decision: "Class code = 6 characters from an unambiguous alphabet (Crockford-style base32 excluding I, L, O, U, 0, 1); case-insensitive on entry; stored only as join_code_hash; owner/admin regenerable; join attempts rate-limited."
      by: "{DEV_LEAD}"
      rationale: "Resolves OQ2. Short enough to read aloud/type in a chaotic classroom, ~1B combinations for brute-force resistance when combined with rate limiting, and unambiguous glyphs reduce child entry errors."

    - id: D17
      date: 2026-07-19
      decision: "Early Bird badge = an approved submission whose submitted_at is before the assignment's early_deadline_at; if a per-assignment early_deadline_at is not set, it defaults to 24h before due_at (assignments without a due_at are ineligible)."
      by: "{OWNER}"
      rationale: "Resolves OQ3. Gives a clear, configurable early window with a sensible default that rewards genuine early work without punishing anyone."

    - id: D18
      date: 2026-07-19
      decision: "Spec files are kept at the PROJECT ROOT (SPEC.md, CONTEXT.md, backend_specs/, frontend_specs/, ...), not nested under a spec/ directory. Task files conform to slc_universal_structure.md §8: per-phase subdirectories (tasks/phases/phase-N/), descriptive file names ({ID}_{snake_name}.md), a _summary.md per phase, and a task_registry-shaped task_index.md."
      by: "{DEV_LEAD}"
      rationale: "Reconciles the two framework docs after slc_universal_structure.md was provided: SLC_GETTING_STARTED.md (the operational guide) and this project's existing layout both use root-level spec files and 'Read SPEC.md first', so the structure doc's spec/ wrapper is treated as an illustrative grouping. The more specific task-system rules of the structure doc ARE adopted. User granted 'best suitable choice' for open items."

    - id: D19
      date: 2026-09-05
      decision: "The class countdown, calendar, roadmap, and held/cancelled tracker are all served by ONE table, class_sessions(portal_id, title, topic, starts_at, duration_minutes, meet_url, status, status_reason, moved_from, is_published, position). A reschedule moves the row in place and records moved_from; it never leaves a tombstone row."
      by: "{DEV_LEAD}"
      rationale: "Four surfaces over one row set means what a teacher edits is exactly what a student sees — no second source of truth to drift. Moving in place keeps a class's history (original slot + reason) attached to the class instead of scattering it across rows."

    - id: D20
      date: 2026-09-05
      decision: "A class's display phase (done / live / next / upcoming) is DERIVED from starts_at + duration_minutes at read time by a pure function (src/lib/class-schedule.ts). Explicit statuses exist only for what a clock cannot know: cancelled, rescheduled, and an early 'completed' confirmation. Cancelled classes keep their slot and are excluded from the progress denominator."
      by: "{DEV_LEAD}"
      rationale: "The roadmap has to highlight itself as the term goes on — a teacher who forgets to tick a box must not leave the class looking stalled. Keeping the logic pure makes the whole rule set unit-testable without a database."

    - id: D21
      date: 2026-09-05
      decision: "EXTENDS D14. Phone push is delivered via ntfy (default https://ntfy.sh, self-hostable via NTFY_BASE_URL) rather than a self-run Web Push/VAPID stack. Each user gets a CSPRNG-generated private topic in push_channels, readable only by its owner, never client-chosen, rotatable on demand. Push bodies are title-level only — never feedback text, marks, or other people's names. Push is best-effort and never blocks the action that triggered it. In-app notifications (D14) remain the primary, always-on channel."
      by: "{DEV_LEAD}"
      rationale: "An installed PWA cannot raise a notification while closed without a push server. ntfy gives real phone delivery over plain HTTPS with no key rotation or device registry, and works on the low-end Android this product targets. D14's 'lightweight' intent is preserved: there is still no notification service to operate, and a deployment with no NTFY_* env vars behaves exactly as D14 described."

    - id: D22
      date: 2026-09-05
      decision: "EXTENDS D13. The embed allowlist now covers YouTube, Google Drive (files + folders), Google Slides/Docs/Sheets/Forms, Vimeo, Loom, Dailymotion, Streamable, Canva, Spotify, SoundCloud, and direct media files. The rule from D13 is unchanged and is what makes the expansion safe: a pasted link is parsed to a provider plus an opaque id, and the embed URL is REBUILT from a fixed template — user input is never echoed into an iframe src. Non-matching links render as a plain link card, never an iframe. Iframes are facaded (poster + play button) and only mounted on tap."
      by: "{DEV_LEAD}"
      rationale: "Teachers keep material on Drive and Slides at least as often as on YouTube, so a YouTube-only allowlist pushed real classroom content out of the product. Facading keeps a media-heavy page cheap on a slow connection."

    - id: D23
      date: 2026-09-05
      decision: "Every notification kind is defined once in src/lib/notifications/catalog.ts with a label, a group, a push priority, and a route builder. The resolved in-app route is stored in the notification payload at send time (payload.url) so the bell and the push Click action both land on the exact thing that changed. Time-based reminders (class starting soon, class live, assignment due soon) come from GET /api/cron/reminders, authorized by CRON_SECRET and made idempotent by reminded_at / live_notified_at / due_reminded_at columns claimed before sending."
      by: "{DEV_LEAD}"
      rationale: "A notification that dumps you on the class home page to hunt for what changed is barely a notification. Claiming the timestamp column before sending means a retried or double-scheduled cron run can never notify twice; a missing CRON_SECRET fails closed rather than leaving an open notification trigger."

    - id: D24
      date: 2026-09-07
      decision: "REVERSES D21 and restores D14. External push (ntfy) is removed: the push_channels table is dropped (0020), the /api/cron/reminders route and its scheduling are gone, and notifications are in-app only again — the header bell plus the installed app's icon badge. The notification CATALOG, per-event routing, and the extra event kinds added in D23 all stay."
      by: "{OWNER}"
      rationale: "Owner's call after using it: the push path put a multi-step third-party setup between a student and their notifications, and the time-based reminders it existed to deliver duplicated what the live countdown already shows on screen. Action-triggered notifications were always the valuable ones and are unaffected. Fewer moving parts, no external dependency, no CRON_SECRET to manage."

    - id: D25
      date: 2026-09-07
      decision: "Design system rebuilt on a Supabase-dashboard model: near-neutral surfaces, a single green brand accent (--brand vivid for fills, --primary darkened in light mode for AA text), hairline borders instead of drop shadows, 0.5rem radii, a 14px base type scale, and first-class light + dark via a `.dark` class set before first paint by an inline script. Theme choice is light/dark/system, stored per browser."
      by: "{OWNER}"
      rationale: "The pastel-card look did not survive contact with real data — announcements, videos and classes all grow without bound, and generous rounded cards turned long lists into unscannable walls. A dense dashboard surface keeps colour for meaning and lets a term's worth of content stay readable on a phone."

    - id: D26
      date: 2026-09-07
      decision: "Account settings live at /settings/{profile,appearance,account} behind a section rail, not stacked on /me. Account deletion requires four separate intentions: navigating to the account page, expanding the section, typing your own email exactly, and passing the recent-reauth check."
      by: "{OWNER}"
      rationale: "Deletion was a red button one scroll below the class list, guarded only by a native confirm() — the dialog people dismiss reflexively. Deletion is the single irreversible action in the app and should cost more than a mis-tap; everything else stays fast. /me is now only the class dashboard."

    - id: D27
      date: 2026-09-15
      decision: "SCOPE UNLOCK for Release 2 (P8–P14, plan/release_2_roadmap.md): class containers, speed + caching, secure md/docx/pdf submissions, a recurrence-aware scheduler + calendar, search with suggestions/history, a course catalogue, and a course assistant with a self-updating knowledge index. Supersedes the D19/D20 scheduler UI, which is removed; the class_sessions table and its data are kept and built upon."
      by: "{OWNER}"
      rationale: "Owner's brief. Content had grown past what a single flat feed can hold, and the first scheduler did not hold up in use. The assistant does not grade or mark work, so the CONTEXT 'AI grading' non-goal is respected; P14 guardrails make that explicit."

    - id: D28
      date: 2026-09-15
      decision: "A class (class_sessions row) is the optional parent of assignments, resources and media via nullable class_session_id. NULL means portal-wide. The FK is composite on (portal_id, class_session_id) with ON DELETE SET NULL (class_session_id). Announcements stay portal-wide. Existing list queries gain an optional ClassScope (undefined = all, null = portal-wide, id = one class) instead of a parallel set of class queries."
      by: "{DEV_LEAD}"
      rationale: "The composite FK makes cross-portal attachment impossible in Postgres itself, satisfying the hard rule that one portal's content is never reachable through another's IDs without trusting app code. SET NULL on the one column means deleting a class can never delete student-facing work (a bare SET NULL would try to null portal_id and fail). Nullable + default-unscoped means every pre-R2 row and caller keeps working unchanged. Verified by applying 0001–0021 to a real Postgres."

    - id: D29
      date: 2026-09-15
      decision: "R2 is built in dependency order: P8 class model → P9 cache + optimistic UI → (P10 submissions | P11 scheduler | P12 search) → P13 catalogue → P14 assistant. Task files for a phase are written when that phase starts, not in advance."
      by: "{DEV_LEAD}"
      rationale: "The UI lag has a specific root cause — one useTransition per board so a single click disables every row, zero optimistic state, full router.refresh() after each mutation, and Next.js dispatching a client's server actions serially. The fix's cache tags must be keyed on portal AND class, so fixing it before P8 would mean rebuilding it. Search defines the index the assistant chunks from, and the catalogue supplies the structure it explains. Writing tasks per phase at start keeps them from describing work an earlier phase has since changed."

    - id: D30
      date: 2026-09-16
      decision: "AMENDS D25. The Supabase-style density, hairline borders and type scale stay; the green accent is reverted to the original Wise Portals Google blue (#1a73e8). UI primitives are shadcn/ui (Radix) vendored into src/components/ui on Tailwind v4 and the shadcn token contract; icons are Hugeicons (free, MIT) behind a single adapter, src/components/icons.tsx. Section artwork images are removed. The portal is a sidebar shell with breadcrumbs and one page per section and per class (/p/[slug]/classes/[classId]); account pages share the same shell."
      by: "{OWNER}"
      rationale: "The owner asked for the dashboard's structure, not its colours, and for a less childish look. Vendored primitives are committed source that can be reviewed and never change on an npm update. One icon adapter means no page depends on an icon package."

    - id: D31
      date: 2026-09-16
      decision: "AMENDS D29. Caching is request-level dedupe (React cache()) + path revalidation inside each mutation (portalAction → revalidatePath('/p/{slug}', 'layout')) + a short client router cache (staleTimes dynamic 30s), NOT a tagged server data cache. Dates render with an explicit locale and IANA zone: the class's zone on the server, the viewer's after mount."
      by: "{DEV_LEAD}"
      rationale: "Every read runs as the signed-in user under RLS; a shared data cache would either be per-user (little gain) or serve one user's rows to another, and cookies() cannot run inside unstable_cache. Revalidating inside the action returns the fresh page in the action's own response, removing the second round-trip router.refresh() cost. Explicit locale + zone is the only way server and client HTML agree (React #418)."

    - id: D32
      date: 2026-09-16
      decision: "Co-teacher invite tokens are owner-only at the database (0022 invites_select), matching the owner-only rule for creating them. Every response carries frame-ancestors 'none' / X-Frame-Options DENY, nosniff, a strict referrer policy and HSTS. Any user-typed link that can be rendered as a link must pass the shared http(s)-only schema. Notification routes are resolved when read, not stored at send time."
      by: "{DEV_LEAD}"
      rationale: "A token is all it takes to join as a co-teacher, so readable = creatable. Settings and account deletion must not be frameable. z.string().url() accepts javascript: URLs. Stored routes went dead the moment sections became pages."

    - id: D33
      date: 2026-09-16
      decision: "Submission files are limited to kinds with a byte-level inspector (src/lib/files/kinds.ts): pdf, docx, md, txt, png, jpg, jpeg, webp. Each file is inspected from the STORED object at submit and deleted if refused; the database refuses any other extension even when an assignment's list is empty. Only images open inline; every other file is signed as an attachment download. User Markdown renders only through SafeMarkdown (no raw HTML, http(s)/mailto links only, no remote images)."
      by: "{DEV_LEAD}"
      rationale: "Students struggled with formats, but every accepted format is an attack surface: DOCX is a ZIP (bombs, traversal, macros, embedded OLE), PDF can carry JavaScript and launch actions, Markdown can carry HTML and tracking images. Inspecting the declared sizes of a ZIP's central directory refuses a bomb without expanding it. Attachment-only serving contains whatever a byte scan cannot see (compressed PDF object streams)."

    - id: D34
      date: 2026-09-16
      decision: "REPLACES the D19/D20 scheduler. Recurring classes are class_series rows (RRULE subset + IANA zone) whose occurrences are real class_sessions. Editing a series changes only future, scheduled, never-hand-edited classes; a class with work attached is never deleted by a series edit. Moving a class requires a reason and keeps moved_from. A moved class is a normal class at its new time (it can be next, live and joined). Calendars lay out days in the viewer's zone; class times are entered in the classroom's zone."
      by: "{DEV_LEAD}"
      rationale: "Content attaches to classes (D28), so occurrences must be rows, and a rule edit must never silently delete a class students have work in. Fixing the wall-clock time in a named zone is the only way a weekly class survives a DST change. The earlier model made 'rescheduled' a dead end — a moved class vanished from the countdown."

    - id: D35
      date: 2026-09-16
      decision: "Search reads a trigger-maintained search_documents table whose RLS mirrors each source table's own visibility, queried through a SECURITY INVOKER function. Index writers are SECURITY DEFINER with EXECUTE revoked from anon and authenticated explicitly. The browser searches through a GET route handler (abortable, parallel), never a server action. Search history lives only in the viewer's localStorage."
      by: "{DEV_LEAD}"
      rationale: "One index keeps search fast and gives P14 its source rows, but an index is a copy of the content and must never be a side door: mirroring RLS row-for-row, invoker security for reads and private writers for maintenance keep it exactly as visible as the pages. Supabase grants new functions to API roles directly, so revoking from PUBLIC alone is not enough. Server actions run serially and can't be cancelled, which would make type-ahead lag behind the typing."

    - id: D36
      date: 2026-09-16
      decision: "The course assistant calls Claude through the official Anthropic SDK (claude-opus-5 by default, adaptive thinking, server-side refusal fallbacks) and streams the reply in the Vercel AI SDK's UI message protocol, so the browser uses useChat with AI Elements components vendored onto our tokens. Its knowledge is live, RLS-scoped tool calls over the classroom's own tables and the search index — not an embedding copy. Chat history from the browser is reduced to plain user/assistant text before it reaches the model, and answers render only through SafeMarkdown."
      by: "{OWNER} (Vercel AI SDK + AI Elements) and {DEV_LEAD} (Claude via the Anthropic SDK)"
      rationale: "The owner asked for the Vercel agent SDK and its UI; Claude's own SDK is what the Claude API guidance requires and gives direct access to adaptive thinking, refusal fallbacks and cache placement. Streaming in the AI SDK protocol satisfies both. Tool-based retrieval over live data has no index to fall behind the classroom, needs no embeddings provider, and keeps every answer inside what the asker may already read. Anything the client sends can be forged, so only text survives the trip to the model."

    - id: D37
      date: 2026-09-21
      decision: "SCOPE UNLOCK (P16) + design. The course agent may change the classroom for a teacher, but only by proposal: a propose_* tool validates and previews the change on the server and returns an HMAC-signed, single-use, 15-minute proposal; the teacher approves it on a card; POST /api/assistant/actions verifies it and runs the SAME exported server action the UI uses. Single use is check_rate_limit('agent-action:'||id, 1, 86400), called fail-closed. Every decision is written to audit_logs as agent.<tool>, and the next turn learns outcomes from there, never from the browser. Students get no write tools. The agent can never delete an assignment that has submissions (the FK cascade would erase student work); it offers archive. Grading, XP, members, settings and file uploads stay out of scope. No migration is needed."
      by: "{OWNER} (asked for teacher tools, one tested tool group at a time) and {DEV_LEAD} (approval design)"
      rationale: "A model that can write can be talked into writing, by a misread sentence, a hallucinated id or text planted in content. Keeping execution behind a click and inside the existing actions means no new write path has to be trusted: role checks, schemas, RLS, move reasons, series safety, audit, notifications and revalidation are the ones already in use. Signed proposals avoid a new table, so nothing waits on a migration, and they keep D36 intact: the browser history still reaches the model as text only. The AI SDK's own approval flow was not used because it needs tool calls to round-trip through that history."
    - id: D38
      date: 2026-09-21
      decision: "AMENDS D37 (owner approved the list and extended it). Teacher tools are grouped one per thing with an op field (propose_assignment, propose_class, propose_series, propose_announcement, propose_resource, propose_media, propose_course_module, propose_lesson, plus bulk due dates, bulk classes and move-to-class). Added: video and image media, assignment link attachments, bulk class cancel/shift, course modules, lesson edits and quiz show/hide, assignment stats (counts only). Students get read-only study tools: lessons, open work, own feedback, own quiz review (attempted quizzes only), class materials. The system prompt and tool set are byte-stable per role; classroom, date, time and approvals travel in a server context block on the latest message; tool results are compacted and repeats short-circuited; history is budgeted."
      by: "{OWNER} (more teacher tools, student tools, caching and token care) and {DEV_LEAD} (grouping, prefix layout)"
      rationale: "Every step re-sends the whole prompt, and the configured provider has a token-rate limit, so the prefix is the cost. One tool per thing keeps definitions small and the choice easy. A prefix identical for every student (or teacher) is one the provider caches across the whole deployment; anything per-classroom or per-day in it would defeat that. Role authority stays with the server, which picks the prompt and the tools; nothing typed into a message can change it."
    - id: D39
      date: 2026-09-21
      decision: "Found while building P16. (1) Tool schemas sent to a provider are lenient: no required list, every field nullable, Required. noted in its description; our Zod validation stays strict and answers a bad call with a message the model can act on. (2) The agent live checks run against a second dev server (port 3100, NEXT_DIST_DIR=.next-e2e) whose model is a scripted stand-in (scripts/lib/standin-model.mjs), each task in its own throwaway classroom; a run sweeps what an interrupted run left, and next.config.ts reads NEXT_DIST_DIR. (3) propose_series update is refused while an upcoming class in the series is moved, cancelled or detached."
      by: "{DEV_LEAD}"
      rationale: "(1) Groq checks tool arguments itself and throws the whole reply away on a mismatch; a null for an optional field and an omitted op each gave a student an empty answer. A refusal the model reads is recoverable; a provider rejection is not. (2) Real-model runs used up the free Groq daily allowance, which the owner's classroom shares, and a model cannot be made to fall for an injection on demand; the stand-in is deterministic, free, and sees what goes over the wire. Per-task classrooms keep tasks apart and under the per-person rate limit. (3) See the next open question: the planner would shift every later class by a week."
    - id: D40
      date: 2026-09-22
      decision: "The colour per kind of thing (ten section hues, ten world hues, eight avatar hues, coloured panel stripes) is replaced by six roles: brand, neutral, success, warning, danger, gold. Kinds are neutral and told apart by icon and label; the blue brand marks where you are and what you can act on; the status colours only mean a status; gold is XP and rank. Emails follow the same roles. Supersedes the per-kind colours of commit 535da84."
      by: "{OWNER}"
      rationale: "The owner found the app too colourful and wrongly coloured to look professional. Carbon, Primer and Atlassian agree: greys carry the interface and colour is kept for meaning. When everything is coloured nothing stands out, and a green that means 'resources' competes with a green that means 'approved'."
    - id: D41
      date: 2026-09-22
      decision: "A new submission version starts from the latest one: its files carry over (keep_file_ids), each removable, and its text and link are prefilled. After submitting, the form offers 'Change or add files' without a reload. Picking past the file limit keeps what fits."
      by: "{DEV_LEAD}"
      rationale: "Students reported they couldn't submit multiple screenshots. Picking several at once worked, but a resubmission started empty and replaced every file, and the teacher's review shows the latest version only, so adding one screenshot hid the rest. Reusing the stored objects needs no migration; nothing deletes submission files."
    - id: D42
      date: 2026-10-09
      decision: "Attendance for online classes: the student taps 'I'm here' while the class is on (open 15 minutes before to 30 after it ends, late after 10 minutes in) and the teacher confirms or overrules it afterwards. Attending pays XP (5 present, 3 late) and builds a streak. Every write goes through SECURITY DEFINER functions in migration 0029; class_attendance has a select policy and no write policy at all. A class nobody took a register for, and an excused absence, are skipped by the streak rather than counted against the student."
      by: "{OWNER}"
      rationale: "Presence in the portal is not presence in the call, so nothing is inferred automatically — a register that lies is worse than no register. Self check-in gives evidence and punctuality for free; the teacher's override keeps it honest. Attendance is also the signal the weekly truth about a student needs (D44), which is why it came before the triage board."
    - id: D43
      date: 2026-10-09
      decision: "The classroom cover image is a greeting, not a banner: it appears once per visit to a classroom and folds away after about 2.6 seconds. The strip it occupied now carries 'pick up where you left off' — the live class, work sent back, work due, the next unfinished lesson, the review queue — plus, in front of those, the page the viewer was last on. The classes themselves appear as a grid on the overview and as a layout on the Classes page."
      by: "{OWNER}"
      rationale: "The best strip of the overview was spent on an image that said nothing, and classes were reachable only through a side page. The last-visited card is kept in the browser's localStorage, never on the server: where a student browsed is not something a classmate, a teacher or the server needs to be able to read."
    - id: D44
      date: 2026-10-09
      decision: "The product's one differentiator is 'a classroom that notices': a per-student signal model (attendance, submissions, quiz mastery, lesson progress, last seen) feeding two faces of one engine — the teacher's Monday triage board (who needs attention, with an action the agent drafts and the teacher approves) and the student's weekly note. The measure is students with zero teacher contact in 14 days, driven to zero. The triage board is the next phase (P18)."
      by: "{OWNER}"
      rationale: "Google Classroom gives the feature list away free, so features are not the moat. The agent with scoped classroom access and an approval loop is, and pointing it at attention-at-scale is what an academy actually buys: fewer teacher hours and a renewal argument a parent can read. More features would dilute it."
    - id: D45
      date: 2026-10-10
      decision: "D44 sharpened by research: the one feature is the weekly note to every family. Each week the classroom drafts one honest message per student from what it already holds (classes attended, work handed in, quiz results, fee status, one next step); the teacher approves the whole class from a list ranked by who needs attention, and each note opens in WhatsApp ready to send (a wa.me link, no API, no keys, no cost). The student sees the same note in the app; the parent gets a private, revocable progress link that needs no account. D44's triage board is the screen the teacher approves from. Built as P20, after guest access (P18) and fees (P19), because the note reports both."
      by: "{OWNER}"
      rationale: "Google Classroom already flags at-risk students to teachers (Analytics tab, June 2025, Education Plus only), so a teacher-only board is not unique. What Google does not do is reach the family: guardian summaries are email-only, off by default, have no grades and need Workspace accounts. Randomised trials show the family is the lever: weekly texts to parents cut course failures 28% and raised attendance 12% (Bergman and Chan); one sentence a week from the teacher cut course failure 41%, 'what to improve' beating praise (Kraft and Rogers); parents underestimate absences by half and telling them the true number cut chronic absence over 10% (Rogers and Feller). Tutors here already live in WhatsApp. Sources in plan/phase_18_open_doors.md."
    - id: D46
      date: 2026-10-10
      decision: "Guest access through Supabase anonymous sign-ins. Anyone can start without an email: a guest gives a name and is in, as a teacher (one classroom) or as a student (join, submit, check in, take quizzes, poke). Saving the account later links an email (or Google) to the same user id, so nothing moves. Anything involving money, other people's contact details or AI spend needs a saved account: fees set-up, the weekly family notes, the course agent, a second classroom, and the high-risk owner actions that need a password. Guest data is temporary: purge_stale_guests() removes guests idle for 30 days who own nothing and belong to no saved teacher's classroom; it is never scheduled by the app (D-rule: no unasked deletes), the owner runs or schedules it."
      by: "{OWNER}"
      rationale: "Sign-up walls lose people before they see the product (Duolingo's growth lead credits moving sign-up after the first lesson with about 20% more daily users). A guest id that becomes a real account keeps every row in place, where a browser-only guest would have to be migrated and could never share a classroom. The purge rules protect real classrooms: a guest student in a saved teacher's class is that teacher's record and is never removed automatically."
    - id: D47
      date: 2026-10-10
      decision: "Fees are tracked and confirmed, not processed: a classroom fee plan (monthly or one-time, any currency, PKR by default, with payment instructions such as a Raast ID, IBAN or wallet number), per-student overrides (custom amount or waived), dues per period, and payments that are either recorded by a teacher or claimed by the student ('I've paid', with an optional screenshot in private storage) and confirmed or rejected by a teacher. A confirmed payment gets a numbered receipt. Every write goes through SECURITY DEFINER functions; a student sees only their own fees and classmates never see anyone's. No payment gateway yet."
      by: "{OWNER}"
      rationale: "Fee leakage is the pain small academies name first (Classplus's founding story), and the families in this market already pay by Raast, bank transfer or wallet and send a screenshot. Matching that habit with claim-and-confirm (the same shape as attendance, D42) needs no merchant account, no keys and no fees per transaction. A gateway is the owner's later decision and slots in as one more way a payment gets recorded."
    - id: D48
      date: 2026-10-10
      decision: "The product is called Wise Classroom in everything a person sees (titles, emails, the installable app, copy). 'Portal' no longer appears in user-facing text; the create page lives at /classrooms/new with /portals/new redirecting. Internal names stay: the portals table, portal_id, /p/{slug} links already shared in WhatsApp groups, the repository and package names. The name lives in one constant (src/lib/brand.ts)."
      by: "{OWNER}"
      rationale: "The owner asked for the name to be Wise Classroom, not Wise Portal. Renaming tables and routes would break shared links and every query for no visible gain; the visible name is what users meet. One constant makes the singular/plural choice a one-line change."
    - id: D49
      date: 2026-10-07
      decision: "Google sign-in (AUTH-11, BE-P1-06) is on whenever the Supabase project has the Google provider enabled, read from its public /auth/v1/settings (cached 5 min); no app env var. Sign-in and sign-up show 'Continue with Google'; `next` rides in the wp_next cookie through the round-trip. Google-only accounts reauthenticate (AUTH-08) through Google: /auth/callback opens the reauth window only if the same user comes back, and signs out any other account. The reauth dialog lets an action through when the window is already open. 0028 names new profiles from Google's full_name."
      by: "{DEV_LEAD}"
      rationale: "The provider is configured in the Supabase dashboard, so a second flag in the app could only drift from it and show a button that leads to an error page. Accounts created with Google have no password, so password-only reauth would have locked them out of deleting their account or transferring a class. A Google reauth leaves the page, so the action it interrupted can't resume by itself; skipping the dialog inside the window matches what the server already accepts."

  open_questions:
    - "OQ4 (owner) — P11 series planner: planSeriesUpdate pairs editable future classes with the new times in date order and does not reserve the slot of a moved, cancelled or hand-edited class, so a series edit then shifts every later class a week and adds a class in the freed slot. The Classes page is affected today. Fix: pair by series_slot against the old rule. Details in contract/agent_tools_schedule.md known_issue."
    - "OQ5 (owner) — Groq free tier is 200,000 tokens a day and 8,000 a minute for the whole deployment, about 20 to 40 questions a day. Choose: a paid Groq tier, a Gemini key (larger free tier), or Claude. The prefix is already built to be cached by all three."

  resolved_open_questions:
    - "OQ1 (structure doc absent) — RESOLVED: slc_universal_structure.md provided; layout reconciled per D18."
    - "OQ2 (class-code format) — RESOLVED by D16."
    - "OQ3 (Early Bird offset) — RESOLVED by D17."
@end
```
