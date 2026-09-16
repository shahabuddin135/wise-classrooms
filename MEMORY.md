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

  resolved_open_questions:
    - "OQ1 (structure doc absent) — RESOLVED: slc_universal_structure.md provided; layout reconciled per D18."
    - "OQ2 (class-code format) — RESOLVED by D16."
    - "OQ3 (Early Bird offset) — RESOLVED by D17."
@end
```
