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
**D16 class-code format** · **D17 Early Bird offset** · **D18 structure reconciliation**.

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

  resolved_open_questions:
    - "OQ1 (structure doc absent) — RESOLVED: slc_universal_structure.md provided; layout reconciled per D18."
    - "OQ2 (class-code format) — RESOLVED by D16."
    - "OQ3 (Early Bird offset) — RESOLVED by D17."
@end
```
