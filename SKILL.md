---
name: ui-design
description: >-
  Design and build clear, usable, accessible UI that reads like a senior product
  designer made it — not generic AI slop. Use WHENEVER creating or reworking any
  interface: web pages, app screens, dashboards, forms, landing pages, checkout,
  admin panels, settings, onboarding, feeds, SaaS tools, education/classroom
  portals, or single components — across every product category. Trigger even
  when the user never says "design": "build me a signup page", "make a pricing
  section", "a dashboard for our metrics", "redesign this so it doesn't look
  AI-generated", "why does my UI look generic/cheap/slop", "lay out the homepage".
  Governs layout, information hierarchy, spacing, typography, color, touch
  targets, icons, copy, empty/error/loading states, accessibility, and
  privacy/security UX. Not for pure backend logic, data pipelines, or prose with
  no interface. Pair with frontend-design for this environment's styling tokens
  when writing the frontend code.
---

# UI Design

Build interfaces that a distracted person can understand in ten seconds, on a cheap
phone, without a manual. That single test is the whole skill. Everything below
exists to help you pass it.

Most AI-generated UI fails not because it's ugly but because it optimizes for the
*screenshot* instead of the *use*. It looks polished in isolation and collapses
the moment a real person tries to do a real task under real conditions. Slop has a
signature: a giant hero before any real content, walls of same-looking cards with
brand-flavored labels ("Insights," "Boosters," "Momentum"), icon-only buttons,
color as the only signal, and a "Something went wrong" for every error. This skill
is a set of reasons and defaults for doing the opposite.

The guidance here is grounded in established standards — Nielsen Norman Group
usability heuristics, Material and Apple Human Interface Guidelines, WCAG
accessibility criteria, Baymard form research, and OWASP for the security-facing
parts. You don't need to cite them; just internalize why they point the same way.

## The workflow

Work in this order. Each step constrains the next, which is why skipping ahead
produces incoherent screens.

1. **Understand the job.** Who uses this, on what device, under what pressure, to
   accomplish what one primary task? A parent checking a balance one-handed on the
   bus is a different design than an analyst at a 27" monitor. If the user hasn't
   said, infer the most demanding realistic context and design for that — it
   degrades gracefully to easier ones.
2. **Order by priority, not by aesthetics.** List everything the screen must show,
   then sort by time-sensitivity and task-centrality. The most urgent, most-used
   thing goes highest and largest. Marketing and decoration go last or nowhere.
3. **Choose structure.** Distinct, labeled sections beat one endless mixed feed.
   Favor **recognition over recall** (show options, don't make people remember
   paths) and **progressive disclosure** (core actions first, complexity on
   demand). See "Layout & structure" below.
4. **Lay out mobile-first**, then expand. A single vertical column that works on a
   320px-wide phone is the hard case; widening it for desktop is easy. The reverse
   is not.
5. **Design every state**, not just the happy full one — see
   `references/states-and-copy.md`. Empty, loading, partial, success, warning,
   error, offline, locked, and expired are not edge cases; they're most of real
   usage.
6. **Make it accessible as you go**, not as a QA pass — see
   `references/accessibility.md`. Contrast, targets, focus, labels, and reflow are
   design decisions, not cleanup.
7. **Get the security/privacy UX right** if the interface touches auth, sharing,
   permissions, destructive actions, or anyone's data — see
   `references/security-privacy.md`.
8. **Run the ship review** (bottom of this file) before you call it done.

## Layout & structure

The safe default for almost any content-driven screen is a **mobile-first
vertical stack with clearly labeled sections and a stable identity band at the
top.** Put *what this is and its current state* first, not a promotional banner.

- **Identity before marketing.** The top band answers "where am I and what's my
  status" — the page/product name (the largest text element), a one-line
  description, the current state (role, visibility, connection), and the single
  most likely next action. Not a full-screen gradient hero with a mascot.
- **Sections over feeds.** Related-but-different tasks (e.g. announcements vs.
  work items, activity vs. settings) belong in visibly separate, headed sections
  on the same page — not blended into one scrolling stream where nothing can be
  classified at a glance.
- **A small, persistent navigation.** On phones, a bottom bar or top set of
  **3–5** destinations is plenty. On tablet/desktop, a sticky side rail or section
  outline can expose more anchors without cramming the phone UI. Never hide major
  destinations behind an ambiguous hamburger when they'd fit as obvious anchors.
- **Progressive disclosure.** Show the few things a newcomer needs; reveal advanced
  controls, filters, and settings on request. A screen that shows everyone
  everything serves no one.

Detailed spacing, type, color, icon, and responsive-navigation rules live in
`references/foundations.md`. Read it when you're making concrete visual decisions;
the essentials you'll use constantly are inlined below so you rarely have to.

## The rules you'll use on every screen

These are the high-frequency defaults. `references/foundations.md` explains and
extends each.

- **Spacing: a 4/8 system.** Predictable rhythm (roughly 4px fine, 8px tight, 16px
  card padding, 24px between cards, 32–40px between major sections) lets people
  instantly see what belongs together. Exact numbers matter less than consistency.
- **Type: one sans-serif family, a small role-based scale.** Page title →
  section title → card title → label → body → helper. Strong contrast between
  heading and body sizes. No decorative fonts for interface text.
- **Labels: literal and verb-led.** "Submit assignment," "Open resource,"
  "Delete project" — not "Initiate deliverable" or cute brand words. People
  shouldn't have to decode "Boosters" when you mean "Assignments."
- **Color reinforces, never carries meaning alone.** Every status (success, error,
  late, locked) must combine **text + icon + color**, because color-blind users and
  glanceable-scanning users both lose color-only signals. Meet WCAG AA contrast for
  text.
- **Touch targets: 44×44 CSS px for anything primary.** WCAG's floor is 24×24, but
  aim for ~44px and oversize the main actions. Don't crowd a destructive action
  next to a benign one.
- **Icons: icon + text for anything primary.** Reserve icon-only buttons for
  secondary utilities (More, Info, Share) where a tooltip can clarify. A tooltip
  can label an icon; it must never explain a workflow.
- **Help lives in the interface.** Prefer contextual, on-demand help and
  well-written empty states over forced full-screen tutorial overlays (which are
  skipped and forgotten) and hover-only hints (which don't exist on touch).

## No dark patterns

Good UX is honest UX. Don't manufacture urgency that isn't real, pre-check
consent, bury the decline option, disguise ads as content, use confirm-shaming
copy ("No thanks, I hate saving money"), or make cancellation harder than signup.
For engagement mechanics (points, streaks, leaderboards, badges), reward genuine
outcomes over raw activity, put a person's own progress before any public ranking,
and never build shame loops. This matters most for products used by children or
vulnerable people; the detailed ethical-gamification guidance is in the education
category, but the principle is universal.

## Category playbooks

The foundations above are universal, but each product category has its own traps
and its own "what goes where." Read the relevant section of
`references/categories.md` before laying out a category-specific screen. It covers:

- **Education / classroom portals** — the worked example, with ethical gamification
- **Dashboards & analytics** — priority, glanceability, avoiding the widget mosaic
- **E-commerce & checkout** — trust, findability, cart/checkout friction
- **SaaS & productivity tools** — density, keyboard flows, empty-first onboarding
- **Marketing & landing pages** — the one place a hero is right, and how to do it
- **Social & feed** — feed vs. sections, moderation and safety surfaces
- **Forms & onboarding** — validation, field design, progressive collection

If a request spans categories (e.g. a SaaS app with a marketing site and a
dashboard), read each relevant section — the rules differ and sometimes conflict
on purpose.

## Anti-slop red flags

If a draft has any of these, stop and simplify before continuing:

- A large hero or brand banner sitting above the actual content/task
- More than five primary navigation destinations on mobile
- Walls of same-shaped cards with vague, brand-flavored labels
- Icon-only primary actions; tiny chips used as core controls
- Several visual styles (radii, shadows, spacing systems) mixed on one screen
- Decorative or engagement widgets placed above the primary task
- Generic errors ("Something went wrong," "Invalid input") with no cause or fix
- Status shown by color alone
- Admin/owner controls mixed into the default end-user view
- Forced tutorial overlays; hover-only instructions
- Placeholder text used *instead of* a real label

## The ship review

Before declaring an interface done, answer these. A "no" is a to-do, not an
opinion.

1. Can a first-time user find and start the primary task in under ten seconds?
2. Does every state explain itself — empty, loading, error, success, offline?
3. Is any meaning carried by color alone? (It shouldn't be.)
4. Do the primary actions meet ~44px targets and sit apart from destructive ones?
5. Does the page reflow cleanly at 320px wide and at 200% zoom, with no horizontal
   scroll or lost content?
6. Are labels literal and errors specific about what failed and how to fix it?
7. Would this still make sense on a cheap phone, in a noisy room, for a distracted,
   non-expert person?
8. If it handles auth/sharing/permissions/deletion or personal data, did you check
   `references/security-privacy.md`?

The final rule, when in doubt between two designs: the impressive one that makes
someone think harder, scroll farther, or tap more carefully is the wrong one.
Choose the version that's easier to understand in ten seconds, on a phone, by a
distracted person. That's the standard.

## Reference files

Read these as needed — don't front-load them all.

- `references/foundations.md` — spacing/grid, typography, color, iconography,
  responsive navigation, touch targets (the detailed visual system)
- `references/states-and-copy.md` — every UI state, empty/error/success formulas,
  microcopy do/don't, inline validation
- `references/accessibility.md` — the WCAG-derived design checklist
- `references/security-privacy.md` — authorization UX, sharing/audience language,
  auth and password-recovery flows, destructive actions, designing for minors
- `references/categories.md` — per-category playbooks (read the relevant section)

When you actually write frontend code in this environment, also consult the
**frontend-design** skill for its styling tokens and constraints — this skill
decides *what* to build and why; that one helps with *how* to style it here.