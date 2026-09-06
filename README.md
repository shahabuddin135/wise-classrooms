# Wise Portals

Simple, friendly classroom portals — announcements, assignments, resources,
media, progress, badges, and a leaderboard, in one mobile-friendly page. The
individual **portal name** is the prominent title; Wise Portals branding stays
small and quiet.

Built with **Next.js (App Router) + Supabase (Postgres, Auth, Storage, RLS)**,
TypeScript (strict), Tailwind CSS, and Zod. Spec-driven via the SLC docs in this
repo — start any implementation session by reading [`SPEC.md`](./SPEC.md).

---

## Requirements

- Node.js ≥ 20 (uses `node --env-file`), pnpm
- A Supabase project (free tier is fine)

## Environment variables

Copy `.env.example` → `.env.local` and fill in from **Supabase → Project Settings → API keys**:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL (public) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (public, RLS-protected). Legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` also accepted |
| `SUPABASE_SECRET_KEY` | **Server-only** secret key (bypasses RLS). Legacy `SUPABASE_SERVICE_ROLE_KEY` also accepted |
| `NEXT_PUBLIC_SITE_URL` | Base URL for auth email redirects |

Optional — phone notifications and scheduled reminders.

Push works with **no configuration**: it defaults to the public `https://ntfy.sh`
server, and nothing is ever sent for anyone until they personally switch push on
from **Your account**. Each person gets a private, randomly generated topic that
only they can read, and push bodies stay title-level ("Submission approved ·
Algebra") — never feedback text, marks, or another student's name. Set
`NTFY_BASE_URL` to run your own ntfy server instead.

`CRON_SECRET` is the one that genuinely gates a feature: without it the reminder
route refuses every request, so class reminders and due-date nudges never fire.

| Variable | Purpose |
|---|---|
| `NTFY_BASE_URL` | ntfy server for push delivery (default `https://ntfy.sh`; self-hostable) |
| `NTFY_TOKEN` | Access token, only if your ntfy server requires auth to publish |
| `NTFY_TOPIC_PREFIX` | Cosmetic prefix on generated topic names (default `wisecls`) |
| `CRON_SECRET` | Bearer token for `GET /api/cron/reminders`. **Required** for class reminders, live-class pings, and due-date nudges — the route fails closed without it |
| `REMINDER_WINDOW_MINUTES` | How far ahead a class is announced. Default 30 — see the table below |

### Scheduling the reminder job

Use **Supabase Cron** (`pg_cron` + `pg_net`) — it runs every 5 minutes on the
free plan, which is what makes "class starts in 20 minutes" actually arrive 20
minutes before class. Vercel Cron can't: its Hobby tier caps at one run per day
and rejects anything more frequent *at deploy time*.

1. Deploy the app and set `CRON_SECRET` on your host — Supabase calls the
   endpoint over the public internet.
2. Open **Supabase Dashboard → SQL Editor**, paste
   [`supabase/cron/reminders.sql`](supabase/cron/reminders.sql), replace the two
   `{PLACEHOLDER}` values, and run it.

The secret goes into Supabase Vault, so `select * from cron.job` shows a lookup
rather than your token. That file also carries the verification queries and the
one-liner to stop the job.

| Cron interval | `REMINDER_WINDOW_MINUTES` | What people get |
|---|---|---|
| Every 5 min (default) | unset (30) | "Starting in 20 minutes" nudges, plus a live-now ping the moment the Join button opens |
| Once a day | `1440` | A morning digest of the day's classes. The live-now ping disables itself — it can't be timely on a daily job |

Any scheduler works; it's a plain authenticated GET:
`curl -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/reminders`.
On Vercel **Pro** you could instead add
`{ "crons": [{ "path": "/api/cron/reminders", "schedule": "*/5 * * * *" }] }`
to a `vercel.json` — but don't run both, or every reminder fires twice as often
for no benefit.

Everything else — the countdown, the Join button, and every notification caused
by someone's action — is independent of this job and works with no cron at all.

`.env.local` is gitignored. **Never** commit real keys, and never expose the
secret key to the browser (it's only imported by `server-only` modules).

## Create the Supabase project & apply migrations

1. Create a project at supabase.com.
2. Apply the SQL migrations **in order** — either:
   - **SQL Editor**: paste and run each file in `supabase/migrations/` (0001 → 0009), or
   - **CLI**: `npx supabase login` → `npx supabase link --project-ref <ref>` → `npx supabase db push`
3. In **Auth → Providers/Settings**, enable **Confirm email** (email verification
   is required before joining a portal or submitting). Optionally configure Google.
4. For real users, configure **Auth → Emails → SMTP Settings** with a custom SMTP
   provider. Supabase's built-in sender is for testing, only delivers to project
   team addresses, and is limited to two messages per hour.
5. In **Auth → Email Templates → Confirm signup**, paste
   `supabase/templates/confirmation.html`. This makes confirmation use the
   server-side token-hash flow, so links work across browsers and devices.

The migrations create the schema, enable **RLS with a default-deny posture**,
define `SECURITY DEFINER` helper functions, create storage buckets, and seed the
six system badge templates.

## Seed demo data (optional)

```bash
pnpm seed        # creates "AI Summer Camp — Batch 4" + demo users/content/submissions
```

Idempotent (skips if the demo portal exists). It prints a teacher login for
exploration. **Do not use the demo accounts in production.**

## Run locally

```bash
pnpm install
pnpm dev         # http://localhost:3000
```

## Tests

```bash
pnpm typecheck   # tsc --noEmit
pnpm test        # vitest unit tests (levels, embed allowlist, codes, name modes, schemas)
pnpm e2e:smoke   # live backend happy-path against your Supabase (creates + cleans up data)
```

## Deploy to Vercel

1. Import the repo in Vercel.
2. Add the four env vars (mark `SUPABASE_SECRET_KEY` as a server env, not exposed).
3. Set `NEXT_PUBLIC_SITE_URL` to your deployed URL and add it to Supabase Auth
   **Redirect URLs** (plus `/auth/confirm` and `/auth/callback`).
4. Configure custom SMTP, increase **Auth → Rate Limits → Email sent** for the
   expected signup volume, and install the confirmation template described above.
5. Deploy. Apply migrations to your production Supabase project the same way.

---

## How roles & RLS work

- Membership is **per-portal**: `portal_members(role: owner|admin|student, status)`.
  A user can hold a different role in each portal.
- **Exactly one active owner per portal** is guaranteed by a partial unique index.
- Every portal-owned table has `portal_id` and **RLS enabled**. Read access is
  gated by portal visibility (`portal_published_readable`) and membership;
  write access is limited to active admins/owners.
- Sensitive/owner-only writes (portal settings, roles, XP, badges, transfer,
  delete) go through **`SECURITY DEFINER` functions** or the **server-side admin
  client after `requireRole` checks** — clients never write privileged columns
  directly. The `join_code_hash` column is not even selectable by clients.
- `award_xp` / `evaluate_badges` / `check_rate_limit` have `EXECUTE` **revoked
  from clients** — only trusted server code (service role) can call them, so
  students can never grant themselves XP or badges.

## How private file access works

- Two buckets: `public_assets` (covers, thumbnails, avatars — public URLs) and
  `private_files` (submission files — **no anonymous access**).
- Uploads: the server validates size/extension/MIME/count against the
  assignment's `submission_config`, generates a **safe key**
  (`{portal}/{user}/submissions/{assignment}/{uuid}.ext`), and mints a
  **signed upload URL**. The browser never chooses the path.
- Downloads: `getSubmissionFileUrl` verifies the caller is the owning student or
  a portal admin, then mints a **short-lived (120s) signed URL**. Raw storage
  paths are never exposed.

## Architecture summary

- `src/app` — App Router routes (auth, `/p/[slug]` dashboard, assignment detail, `/me`).
- `src/lib/supabase` — browser / server (cookie) / admin (service-role) clients + generated-style DB types.
- `src/lib/actions` — server actions (auth, portals, members, content, assignments, submissions, gamification, account).
- `src/lib/data` — RLS-scoped read helpers.
- `src/lib/auth` — `requireUser/Verified/Membership/Role/RecentReauth` + page guards.
- `src/lib/validation` — shared Zod schemas (client + server).
- `supabase/migrations` — schema, RLS, functions, storage, seed templates.

## Security notes

- Server re-verifies auth + authorization on every mutation; client role/portal/
  XP/ownership/file-paths are never trusted.
- XP is an append-only ledger with a unique idempotency key; leaderboard totals
  are a server-maintained aggregate.
- User text is rendered escaped (JSX); embeds are allowlisted (YouTube →
  canonical URL); external links are `noopener` and open-redirect-safe.
- High-risk owner actions (ownership transfer, permanent purge, account deletion)
  require a recently-authenticated session.
- Rate limiting (DB-backed, cross-instance) protects auth, joining, invitation
  acceptance, submission, and upload.

---

*Spec: [`SPEC.md`](./SPEC.md) · backend/frontend specs under `backend_specs/`, `frontend_specs/`.*
