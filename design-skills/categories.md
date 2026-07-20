# Category playbooks

The foundations, states, accessibility, and security guidance are universal. But
each product category has its own priority order, its own "what goes where," and
its own way of going wrong. Read the section that matches what you're building. If
a request spans categories, read each relevant section — their rules sometimes
conflict on purpose (a hero is wrong on a dashboard and right on a landing page).

- [Education / classroom portals](#education--classroom-portals) *(worked example)*
- [Dashboards & analytics](#dashboards--analytics)
- [E-commerce & checkout](#e-commerce--checkout)
- [SaaS & productivity tools](#saas--productivity-tools)
- [Marketing & landing pages](#marketing--landing-pages)
- [Social & feed](#social--feed)
- [Forms & onboarding](#forms--onboarding)

---

## Education / classroom portals

*The fully worked example — the patterns here illustrate how the universal rules
apply concretely, and the ethical-engagement guidance generalizes to any product.*

**Context.** Often used by children or students on cheap phones, one-handed, under
time pressure, with little help. Design for that hardest case: literal labels,
large targets, visible structure, restrained decoration.

**Structure.** A single-page anchored portal with distinct sections beats a
dashboard mosaic or a mixed feed. Recommended order:

1. **Header / identity** — product mark small, the *class/portal name* largest,
   short description, visibility chip, one primary action (Join / Sign in).
2. **Announcements** — highest time-sensitivity; pinned first, timestamped, compact.
3. **Assignments** — the core task. Group by Due soon / Upcoming / Needs changes /
   Completed, status chip on each card, one obvious action (Open, Submit, Resubmit,
   View feedback).
4. **Links & resources** — descriptive link text ("Open chapter notes PDF"), file
   type/size cues.
5. **Media** — thumbnail + title + caption; alt text and captions; never autoplay
   with sound.
6. **Progress** — *your* progress before any class ranking; not at the top.

**Share before signup** for the viewer state; require auth only for member actions
(submission, XP, badges, leaderboard).

**Ethical gamification (generalizes to any engagement mechanic).** Research on
points/streaks/leaderboards is genuinely mixed — outcomes depend on design, and
leaderboards can demotivate lower-ranked users or even lower performance. So:

- Reward **meaningful completion and healthy behaviors**, not clicks or refreshes.
- Badges for **mastery, thoughtful revision, consistency, helpfulness** — the Khan
  Academy model — not sheer volume.
- **Personal progress first, ranking second, public ranking off by default.**
- No streak *punishments*, no "you're falling behind" scare copy, no pay-to-progress.
- Keep XP/badges **server-authoritative**; award only on a qualifying reviewed
  event; rate-limit duplicate submissions.

**Slop to avoid here:** marketing hero above class content; everything-card
dashboard with brand-flavored labels; a gamification arcade (leaderboard, XP wheel,
streak flame) shown before the student even sees today's task.

---

## Dashboards & analytics

**Priority is everything.** A dashboard's job is to answer specific questions fast,
not to display every metric you have. Decide the 3–5 questions this dashboard
exists to answer and lead with those; bury or drop the rest.

- **Glanceability over density.** The top-left / top area holds the most important
  number(s) with clear context (vs. target, vs. last period, trend direction).
- **Avoid the widget mosaic** — a grid of same-looking panels with different colors,
  radii, and shadows is the classic "professional-looking but useless" slop. Group
  related metrics, use consistent card styling, and give each a plain title.
- **Every number needs context** — a bare "1,204" means nothing; show the comparison,
  the unit, and the timeframe.
- **Show data states** — loading skeletons, "no data yet," partial/failed loads, and
  stale-data indicators. A chart with no empty/loading state looks broken constantly.
- **Let people drill down** progressively rather than showing all detail at once.
- Charts: label axes, don't truncate the y-axis to exaggerate, don't use color as
  the only series distinction, keep to a readable number of series.

---

## E-commerce & checkout

**Trust and friction are the whole game.** People abandon on confusion and doubt.

- **Product findability first** — clear search, sensible categories, filters that
  reflow on mobile. Descriptive product titles and honest imagery.
- **The product page** needs price, availability, key specs, real photos, shipping/
  returns clarity, and an unmissable primary action — above decorative content.
- **Cart & checkout: cut every non-essential step.** Offer guest checkout; don't
  force account creation before purchase. Show the running total, shipping, and
  taxes early — surprise costs at the end are the top abandonment cause.
- **Inline validation** on address/payment fields (see states-and-copy.md);
  autofill-friendly, correctly-typed inputs; show which fields are optional.
- **Trust signals in context** — security cues near payment, clear return policy,
  visible support — not a wall of badges.
- **No dark patterns** — no fake scarcity/countdowns, no pre-checked add-ons, no
  hidden fees, no confirm-shaming. They convert once and destroy trust.
- Design the post-purchase states: confirmation with next steps, order tracking,
  and clear error recovery on failed payment.

---

## SaaS & productivity tools

**Density with clarity, for repeat expert use.** Different from consumer apps:
people live here daily and value speed over hand-holding — but new users still need
a gentle start.

- **Empty-first onboarding.** The first-run empty state *is* the onboarding: show a
  sample, a template, or a single clear "create your first X" path — not a modal
  tour that blocks the screen.
- **Consistent layout shell** — a stable nav rail, a predictable content area, and
  a consistent place for primary actions across screens. Muscle memory is a feature.
- **Support keyboard and power use** — shortcuts, bulk actions, and efficient
  defaults, without making them mandatory to discover the basics.
- **Progressive disclosure of settings** — sane defaults visible, advanced options a
  click away. Don't confront newcomers with every configuration knob.
- **Non-blocking feedback** — autosave + "Saved", inline status, Undo. Reserve
  dialogs for the consequential (see security-privacy.md).
- Design the multi-user reality: roles/permissions surfaces, invite flows, and
  honest disabled/locked states for features gated by plan or role.

---

## Marketing & landing pages

**The one place a hero is correct** — because the job here genuinely *is*
persuasion and first impression, not task completion. But it still must be honest
and fast.

- **A real hero** — one clear value proposition in plain language (what this is, who
  it's for, why it's better), one primary call to action, and a supporting visual.
  Not vague inspiration ("Level up your future") with three ambiguous buttons.
- **One primary CTA**, repeated down the page at natural decision points; secondary
  actions clearly subordinate.
- **Scannable sections** — benefits, how it works, social proof, pricing, FAQ — each
  headed and skimmable. Lead with benefits (what the user gets), not feature lists.
- **Honest specifics over hype** — concrete claims, real numbers, real testimonials
  beat superlatives.
- **Fast and accessible** — performance is conversion; still meet contrast, target,
  and reflow rules. A beautiful hero that's unreadable or slow loses.
- Mobile-first: heroes that look great on desktop often bury the CTA below a giant
  image on phones. Check the phone layout first.

---

## Social & feed

**A feed is the right pattern here** — unlike most categories, where a mixed feed is
slop. But it comes with safety obligations.

- **Feed for the timeline, sections for the rest.** The stream is for time-ordered
  content; profile, settings, notifications, and search stay as distinct
  destinations — don't jam them into the feed.
- **Clear content provenance** — who posted, when, and (where relevant) whether it's
  promoted/sponsored. Ads disguised as organic content are a dark pattern.
- **Safety and moderation are first-class UI** — visible report/block/mute on every
  piece of content and every user, sensible defaults for who can interact, and clear
  feedback when you've reported something.
- **Compose and interaction states** — draft, posting, posted, failed-to-post with
  retry; optimistic UI with graceful failure.
- **Notification honesty** — don't manufacture engagement bait ("someone might have
  seen your profile"); make notifications meaningful and easy to tune down.
- Respect the reader: no autoplay with sound, respect reduced-motion, and make
  infinite scroll escapable (clear navigation always reachable).

---

## Forms & onboarding

**Every field is a cost.** The best form is the shortest one that does the job.

- **Ask for the minimum**, and ask progressively — collect what you need *when* you
  need it, not all up front. Split long forms into clear, labeled steps with visible
  progress.
- **Persistent visible labels** (never placeholder-as-label), example hints where
  format matters, and clearly marked optional vs. required fields.
- **Inline validation done right** — validate on blur/submit, not mid-first-keystroke;
  confirm success; keep the error at the field with a specific fix (see
  states-and-copy.md).
- **Right input types** — correct keyboards on mobile, autofill attributes, native
  pickers over custom widgets when the native one is good.
- **Preserve entered data** on error — never clear a form because one field failed.
- **A meaningful success state** — confirm completion and say what happens next, don't
  just dump the user back to a blank screen.
- For onboarding specifically: prefer doing over telling. A short "set up your first
  X" beats a carousel of screenshots people swipe past.