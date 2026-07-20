# Wise Portals — CONSTRAINTS

> Tech stack + hard rules that must never be violated regardless of convenience.
> COLD tier — small by design, never split. These override all plans and tasks;
> the LLM must not propose solutions outside them.

## TECH

- **Frontend**: latest stable Next.js (App Router), TypeScript strict, React
  Server Components where appropriate, Tailwind CSS, shadcn/ui, React Hook Form,
  Zod (shared client+server schemas).
- **Backend**: Next.js server actions / secure route handlers (no separate
  backend unless safety requires it), Supabase Postgres + Auth + Storage + RLS.
- **Deploy**: Vercel-compatible. Service-role key is server-only, never shipped
  to the browser.

## SCALE

- Multi-tenant: many independent portals; each portal isolated by `portal_id` +
  RLS. A portal has up to a few hundred members (classroom scale).
- Used in chaotic classrooms on phones, low-end Android, and slow connections —
  fast first load, paginated/progressive lists, optimized media are required.
- First-release traffic is modest; design for correctness + isolation first,
  then performance. No horizontal-scale/sharding work is in scope.

## HARD RULES

(Machine-readable list in `CONSTRAINTS hard_rules` below — authoritative.)

- Every portal-owned table has `portal_id` and RLS enabled.
- Server re-verifies auth + authorization on every mutation; never trust
  client-sent role/portal/XP/ownership/file-path.
- XP is an append-only ledger with a unique `idempotency_key`.
- Exactly one active owner per portal (DB-enforced).
- Private files only via short-lived signed URLs after authorization.
- User text rendered escaped or as sanitized restricted Markdown; embeds
  allowlisted; status shown with color + icon + text.
- Soft-delete before permanent purge; high-risk owner actions require recent
  reauth. No sensitive data in spec files. Frontend never invents endpoints.

```slc
@block CONSTRAINTS constraints
priority: critical
intent: "Fixed technology choices for the build"
scope: global
depends_on: none

content:
  frontend:
    framework: "latest stable Next.js (App Router)"
    language: "TypeScript, strict mode"
    rendering: "React Server Components where appropriate; minimize client components"
    styling: "Tailwind CSS"
    components: "shadcn/ui (or equivalent accessible reusable components)"
    forms: "React Hook Form for complex client forms"
    validation: "Zod (shared schemas across client + server)"
  backend:
    platform: "Next.js server actions or secure route handlers for mutations — no separate backend unless a real requirement cannot be met safely"
    database: "Supabase Postgres"
    auth: "Supabase Auth"
    storage: "Supabase Storage"
    isolation: "Supabase Row Level Security on every exposed table"
  deployment:
    target: "Vercel-compatible"
    secrets: "Never expose the Supabase service-role key to the browser"
@end
```

```slc
@block CONSTRAINTS hard_rules
priority: critical
intent: "Non-negotiable invariants"
scope: global
depends_on: none

content:
  rules:
    - "Every portal-owned table includes a portal_id and has RLS enabled."
    - "Every mutation verifies authentication AND authorization on the server; never trust client-sent role, portal_id, XP, ownership, or file paths."
    - "XP is an append-only ledger with a unique idempotency_key; never a client-editable value."
    - "Students never self-award XP or change submission-review states."
    - "Exactly one active owner per portal, enforced by database-safe logic."
    - "Content from one portal can never be reached through another portal's IDs."
    - "Assignment submission files are private; access only via short-lived signed URLs after authorization."
    - "User-authored text is rendered escaped or as sanitized restricted Markdown — never raw executable HTML."
    - "Media embeds validated against an allowlist; no arbitrary iframe HTML."
    - "Status is communicated with color + icon + text — never color alone."
    - "Portal deletion is soft-delete first; permanent purge only via a second owner-only action."
    - "High-risk owner actions (ownership transfer, permanent delete) require a recently authenticated session."
    - "No sensitive data in any spec file — use {PLACEHOLDER} tokens."
    - "task_index.md is the ONLY place that tracks task status."
    - "Frontend derives from backend CONTRACT — it may not invent endpoints."
@end
```

```slc
@block CONSTRAINTS limits
priority: high
intent: "Concrete configurable limits and defaults"
scope: global
depends_on: none

content:
  file_limits:
    profile_image: "2 MB"
    resource_image: "5 MB"
    document: "15 MB"
    submission_total: "25 MB"
    allowed_extensions: "configurable per portal"
  level_curve_default:
    - "Level 1: 0 XP"
    - "Level 2: 100 XP"
    - "Level 3: 250 XP"
    - "Level 4: 450 XP"
    - "Level 5: 700 XP"
  xp_defaults:
    first_approved_assignment: "configured assignment reward"
    teacher_bonus_range: "5-25 XP (required explanation)"
    page_activity: "0 XP — never award for opening pages or clicking"
  rate_limited_actions:
    - "login, signup, password reset"
    - "class-code joining, invitation acceptance"
    - "assignment submission, file upload"
    - "public portal reads under abusive traffic"
  accessibility_target: "WCAG 2.2 AA where practical"
@end
```
