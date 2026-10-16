# Wise Classroom

A classroom for tutors and small academies: classes with a join link and a
register, assignments, a course with quizzes, fees with receipts, and one thing
nobody else does well. Every week it drafts a short, honest note about each
student for their family, which the teacher checks and sends from their own
WhatsApp (see MEMORY D45 and `backend_specs/plan/phase_18_open_doors.md` for
the research behind it). Anyone can start as a guest and save the account later.

The product is called Wise Classroom everywhere a person looks; inside the code
a classroom is still a "portal" (`portals` table, `/p/{slug}` links).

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
| `GEMINI_API_KEY` / `GROQ_API_KEY` / `ANTHROPIC_API_KEY` | **Optional, server-only.** Any one of them turns on the course assistant. With none, the assistant simply isn't shown |
| `ASSISTANT_PROVIDER` | Optional. `google`, `groq` or `anthropic` — which one answers when several keys are set |
| `ASSISTANT_MODEL` | Optional. Overrides the model for the provider in use |

`.env.local` is gitignored. **Never** commit real keys, and never expose the
secret key to the browser (it's only imported by `server-only` modules).

## Create the Supabase project & apply migrations

1. Create a project at supabase.com.
2. Apply the SQL migrations **in order** — either:
   - **SQL Editor**: paste and run each file in `supabase/migrations/`, in
     filename order (0001 → the highest number present), or
   - **CLI**: `npx supabase login` → `npx supabase link --project-ref <ref>` → `npx supabase db push`
3. In **Auth → Providers/Settings**, enable **Confirm email** (email verification
   is required before joining a portal or submitting). Optionally switch on
   Google sign-in (see [Google sign-in](#google-sign-in-optional)).
4. For real users, configure **Auth → Emails → SMTP Settings** with a custom SMTP
   provider. Supabase's built-in sender is for testing, only delivers to project
   team addresses, and is limited to two messages per hour.
5. In **Auth → Email Templates → Confirm signup**, paste
   `supabase/templates/confirmation.html`. This makes confirmation use the
   server-side token-hash flow, so links work across browsers and devices.

The migrations create the schema, enable **RLS with a default-deny posture**,
define `SECURITY DEFINER` helper functions, create storage buckets, and seed the
six system badge templates.

Features are additive per migration, and the app degrades politely when one
hasn't been applied yet — it says what's missing instead of erroring:

| Migration | Turns on |
|---|---|
| `0022_security_hardening` | Submission file-key checks in the database, owner-only co-teacher invite links, private poke counts |
| `0023_class_series` | Repeating classes, and live schedule updates over Supabase Realtime |
| `0024_search` | The search index behind Ctrl-K search (before it, search falls back to title matches) |
| `0025_course_catalogue` | The Course page: modules, outcomes and the Markdown outline importer |
| `0026_course_lessons_quizzes` | Lessons students can read ahead, and quizzes that award XP once passed |
| `0027_email_notifications` | Email for the notifications that can't wait, with per-type opt-outs and unsubscribe links |
| `0028_oauth_profile_names` | Google sign-ins start with their real name instead of their email prefix |
| `0029_attendance` | Students tap "I'm here" during a class; the teacher's register; attendance XP and streaks |
| `0030_guests` | Guest accounts (anonymous sign-in) without breaking sign-up, a guest's one-classroom limit, profiles readable only by classmates and teachers, `purge_stale_guests()` |
| `0031_fees` | Fee plans, monthly or course dues, "I've paid" with a screenshot, teacher confirmation, numbered receipts |
| `0032_weekly_round` | The weekly note to every family (This week page), private family links (`/r/{token}`) |
| `0033_new_user_names` | One rule for naming new profiles that covers both Google (0028) and guests (0030); apply it after both |
| `0034_code_submissions` | Students can hand in code files (`.py`, `.js`, `.ts`, `.jsx`, `.tsx`, `.html`, `.css`, `.json`, `.sql`): checked to be plain text, stored as text, shown to teachers highlighted, never run |

## Google sign-in (optional)

"Continue with Google" appears on the sign-in and sign-up pages once Google is
switched on in Supabase. The app asks Supabase whether it is, so there is no app
env var to set, and with Google off the button and its endpoints simply aren't
there.

1. In [Google Cloud Console](https://console.cloud.google.com/) → **APIs &
   Services**, set up the **OAuth consent screen** (External; app name, support
   email). While it is in *Testing*, only the test users you list can sign in;
   publish it to open sign-in to everyone.
2. **Credentials → Create credentials → OAuth client ID → Web application.**
   - Authorized JavaScript origins: `http://localhost:3000` and your deployed URL.
   - Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback`
     (Supabase shows this as the *Callback URL* in its Google provider panel).
3. In Supabase → **Authentication → Sign In / Providers → Google**, switch it on
   and paste the client ID and secret.
4. In Supabase → **Authentication → URL Configuration → Redirect URLs**, add
   `/auth/callback` for every address you sign in from that isn't the Site URL,
   e.g. `http://localhost:3000/auth/callback`.
5. Apply `0028_oauth_profile_names`, then `0033_new_user_names`. On its own,
   0028 names a user from their email, so it would break guest sign-in (guests
   have no email); 0033 keeps both working.

The button can take up to five minutes to appear (or disappear) after the
switch, because the app caches the setting.

Supabase links accounts that share a verified email address, so a Google user
whose email already has an account is signed into that account. Accounts that
only use Google have no password, so the "confirm it's you" step before deleting
an account or transferring a class sends them through Google instead, and only
accepts the same Google account.

## Guest access (optional, recommended)

Anyone can start without an email: a name, "I teach" or "I'm a student", and
they're in. Saving the account later links an email to the same user, so
nothing moves. Guests can't use the course agent, collect fees, send family
notes or become a co-teacher (those need an account you can always sign back
into).

To switch it on:

1. Apply `0030_guests` (it also fixes sign-up for any user without an email),
   and after it `0033_new_user_names`.
2. Supabase dashboard: **Authentication > Sign In / Providers > Allow anonymous
   sign-ins**. Until then `/start` says guest access isn't switched on.
3. **Authentication > Rate Limits**: anonymous sign-ins default to 30 an hour
   per IP. Raise it if a whole class joins from one school network.
4. Optional cleanup, never run by the app: `select * from purge_stale_guests(30);`
   is a dry run that counts idle guests; `purge_stale_guests(30, false)` removes
   them. It never touches a guest who owns a classroom or belongs to a saved
   teacher's class.

## Email notifications (optional)

The bell in the header is the primary channel and always works. On top of it,
the app can email the handful of events that are useless if you find out three
days late: new work, a changed deadline, a cancelled class, a teacher asking for
changes, an invitation. XP, badges, levels and pokes stay in the bell, so the
inbox does not become noise people learn to ignore.

To switch it on:

1. Apply `0027_email_notifications`.
2. Create an API key at [resend.com](https://resend.com/api-keys) and verify the
   domain you want to send from.
3. Set `RESEND_API_KEY` and `EMAIL_FROM` (see `.env.example`). Both are
   server-only. With either missing, nothing is sent and the app carries on with
   in-app notifications alone, so local development needs no mail setup.
4. Make sure `NEXT_PUBLIC_SITE_URL` is your real domain: it is what the links in
   the emails point at.

What an email may contain is deliberately narrow. It carries the title of the
thing that changed, one fixed sentence about what happened, and a link. Never
feedback text, marks, or another student's name — the same rule the bell
follows, because an email sits in an inbox forever and gets forwarded.

Everyone can choose per type at **Settings → Notifications**, and every email
carries an unsubscribe link (plus the one-click header mail clients use).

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

## Course assistant (optional)

Set one provider key and the **Ask** button appears in a classroom's top bar for
its members. It opens the agent's own page at `/p/{slug}/agent`, which is where
the conversation happens: full width on a laptop, full screen on a phone. The
prompt, the tools and everything students see are the same whoever answers — the
provider is a setting, not a rewrite.

| Provider | Key | Default model | Get a key |
|---|---|---|---|
| Gemini | `GEMINI_API_KEY` | `gemini-3.8-flash` | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) — free tier |
| Groq | `GROQ_API_KEY` | `openai/gpt-oss-120b` | [console.groq.com/keys](https://console.groq.com/keys) — free tier |
| Claude | `ANTHROPIC_API_KEY` | `claude-opus-5` | [console.anthropic.com](https://console.anthropic.com) |

With several keys set, `ASSISTANT_PROVIDER` picks the one that answers;
`ASSISTANT_MODEL` overrides its model (for example `gemini-3.5-flash-lite` or
`openai/gpt-oss-20b`, both cheaper and faster than the defaults). The assistant answers only from that classroom, using read-only
tools that run **as the person asking**, so it can never surface a draft, another
classroom, or another student's work. It explains and hints; it does not write a
student's submission or predict marks. Conversations are not stored on the
server: they live in the tab's `sessionStorage`, so moving around the classroom
and coming back keeps the thread, and closing the tab ends it. Usage is rate
limited per person (20 questions per 10 minutes,
150 per day) — raise or lower that in `src/app/api/assistant/route.ts`.

One question gets at most 6 model steps, and the last of them runs with the
tools taken away so the turn always ends in an answer rather than in a pile of
lookups. Opening single items (`get_class`, `get_assignment`) is capped at 3 per
question in `src/lib/assistant/tools.ts`: the list tools already return every
item's title, date and link, so walking a 24-class term one class at a time is
only ever a model going in circles.

### Teachers: changing the classroom from the chat

A teacher can ask the agent to change things: "make a draft assignment on loops
due Friday 9pm", "move Thursday's class to Friday, the lab is booked", "no
classes next week, it's Eid", "add this YouTube video to class 5". **The agent
never changes anything itself.** It drafts the change, and the teacher sees a
card with exactly what will happen, including who gets notified or emailed.
Only the teacher's **Approve** runs it, through the same server action the
page's own button uses, so every rule, audit row and notification is the one the
app already has.

| Tool | What it can do |
|---|---|
| `propose_assignment` | create, edit, publish, unpublish, close, reopen, archive, add or remove a link; delete only when nobody has handed in (otherwise it offers archive) |
| `propose_due_dates` | move up to 20 due dates at once, keeping each one's time of day |
| `propose_class` | schedule, edit, move (needs a reason students see), cancel, restore, delete (work stays) |
| `propose_classes_bulk` | cancel, restore or shift up to 20 classes with one reason |
| `propose_series` | create, change or end a weekly series |
| `propose_move_to_class` | put work, links and media into a class, or back on the whole classroom |
| `propose_announcement` | draft, edit, publish, pin, archive, delete |
| `propose_resource` / `propose_media` | links, videos (YouTube, Vimeo, Loom, Drive and similar), image links |
| `propose_course_module` / `propose_lesson` | modules and their classes, the course intro, lesson text, show or hide a quiz |

It never grades or gives feedback, touches XP or badges, manages members,
changes classroom settings, uploads files or messages students. Students get
none of these tools; their agent is never told they exist.

A card is signed on the server (HMAC, key from `AGENT_ACTIONS_SECRET` or derived
from the Supabase secret), works once, and expires after 15 minutes. Approve
checks the signature, that it is the same teacher, that they are still a
teacher there, and spends the card's id atomically, refusing if it can't be sure.
Every decision is written to `audit_logs` as `agent.<tool>`. No migration is
needed.

**Known limit:** changing a weekly series that has an upcoming moved,
cancelled or hand-edited class is refused. The scheduler would shift every
later class by a week; see `known_issue` in
`backend_specs/contract/agent_tools_schedule.md`.

### Students: studying with the agent

Students can ask what to work on next, have a lesson explained (or in Urdu), see
their own feedback, and find class materials. After taking a lesson quiz they
can ask why they missed questions; before it, the agent will not give answers.

### Tokens and caching

Every step re-sends the tool definitions and the system prompt, so they are
kept byte-identical for everyone in a role and cached by the provider. The
classroom, date and recent approvals ride in a small block on the latest
message instead. A student's prefix is about 2,300 tokens and a teacher's about
4,600; `src/lib/assistant/budget.test.ts` fails if either passes 2,600 or 5,000.
Each answer logs `[assistant] role steps in cached out` to the server console.

On Groq's free tier the daily allowance is 200,000 tokens for the whole
deployment, roughly 20 to 40 questions a day. Past that, people see "The
assistant has used up today's allowance".

### Testing the agent

```bash
pnpm e2e:agent -- --standin     # all checks, scripted stand-in model, no tokens spent
pnpm e2e:agent -- --standin 4 5 # only tasks 4 and 5
pnpm e2e:agent                  # tasks 1-3 against the real model (spends tokens)
pnpm e2e:agent -- --sweep       # remove anything an interrupted run left behind
```

`--standin` starts a second dev server on port 3100 with its own `.next-e2e`
folder, so it never touches the one you are using, and points it at a local
stand-in for the model. Every run uses throwaway `@example.com` accounts with
email turned off, in throwaway classrooms that are deleted afterwards. A run
that is killed is cleaned up by the next one.

## The curriculum

`content/curriculum/*.md` holds the course itself: one file per module, with a
session per `#` heading, a `## Your turn` practice task, a short `## Urdu` recap
and a `## Quiz` whose answers are marked with `- [x]`.

Edit the Markdown, then rebuild the data the app imports:

```bash
node scripts/build-curriculum.mjs          # writes src/lib/course/curriculum.data.ts
node scripts/build-curriculum.mjs --check  # parse and report, write nothing
```

A teacher loads it into a classroom from **Course → Load curriculum**. Running it
again updates what is there by title rather than duplicating it, so quiz history
survives an edit. Each module's `# Project` becomes a draft assignment for the
teacher to date and publish.

Quizzes are marked in the database. `quiz_questions_for_student()` returns the
options with the answer key removed and `submit_quiz()` marks the attempt and
awards the XP, so a student who reads every byte the browser receives still
cannot see which option is correct.

Write the right answer wherever it reads best — first is fine, and that is how
nearly every question in the course is written. Options are reordered per
student before they reach the screen (`src/lib/course/shuffle.ts`), so the answer
is not "A" for everyone, and two students comparing notes are not comparing the
same letters. The order is seeded, not random, so it holds still across a
refresh, and marking is by option id, which reordering does not touch.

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
