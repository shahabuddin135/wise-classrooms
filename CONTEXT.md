# Wise Portals — CONTEXT

> Product intent, user journeys, and non-goals. COLD tier — reload only when
> the product definition changes. Keep small by design (never split).
> Immutable unless the user explicitly changes it. No technical implementation
> details belong here.

## GOAL

Ship **Wise Portals**: a simple, mobile-friendly classroom portal platform where
teachers/owners run one clear dashboard per class (announcements, assignments,
resources, media, progress, badges, leaderboard), viewers read permitted public
content without an account, and joined students submit work, earn XP, unlock
badges, and appear on the leaderboard. It must feel simple to a child, useful to
a teacher, safe to an owner, and trustworthy enough to deploy — with the portal
name as the most prominent title and Wise Portals branding kept quiet.

## NON-GOALS

The LLM MUST reject any feature that violates these exclusions (first release):

- live video classes; real-time classroom chat; student-to-student messaging
  (a **link out** to an external meeting — Meet/Zoom/Teams — is in scope; hosting
  or embedding video calls is not)
- payment subscriptions; parent accounts
- school-wide gradebooks; complex academic grading standards; per-student
  attendance tracking (tracking whether a **class** was held, cancelled, or moved
  is in scope; recording who showed up is not)
- AI grading; plagiarism detection
- native mobile apps; a large plugin system; a complex global search engine

Architect cleanly for future expansion, but do not implement speculative features.

```slc
@block CONTEXT context
priority: critical
intent: "Why Wise Portals exists and who it serves"
scope: global
depends_on: none

content:
  summary: >
    Wise Portals is a simple classroom portal platform. Teachers, instructors,
    class reps, or organizations create separate portals per class. Each portal
    is one clear, mobile-friendly dashboard with announcements, assignments,
    useful links, downloadable resources, images/videos, student progress,
    badges, and a leaderboard. A portal can be shared by link; viewers read
    permitted public content without an account. Students sign up and join a
    portal to submit assignments, earn XP, unlock badges, and appear on the
    leaderboard.
  audience: "Children with mixed technical ability, teachers, and portal owners in chaotic classrooms."
  north_star: "Feel simple to a child, useful to a teacher, safe to an owner, trustworthy enough to deploy."
  design_temperament:
    - "extremely easy to understand, fast to scan"
    - "usable one-handed on a phone, on slow connections"
    - "forgiving of mistakes; friendly but not childish"
    - "engaging without being noisy; no dark patterns"
    - "gamification rewards without shaming, punishing missed days, or pushing unhealthy usage"
  brand_hierarchy:
    - "1. Portal name (dominates)"
    - "2. Current task or section"
    - "3. Classroom content"
    - "4. Wise Portals branding (compact, quiet)"
@end
```

```slc
@block CONTEXT roles
priority: critical
intent: "The four roles and their boundary rules"
scope: global
depends_on: none

content:
  viewer: "Unauthenticated or non-member. Reads permitted published content per portal visibility; sees leaderboard only when owner enables public visibility. Cannot submit, earn XP, access private files, see unpublished content, or edit."
  student: "Authenticated portal member. Views member content, submits/resubmits, sees status + feedback, earns XP, unlocks badges, sees own level/progress, appears on leaderboard per privacy settings, may leave unless restricted. Never self-awards XP or changes review states."
  admin: "Manages portal content, reviews submissions, awards configured/bonus XP, manages students, invites members, views activity logs. Cannot delete the portal, transfer ownership, remove the owner, promote to owner, or change owner-only security settings unless explicitly granted."
  owner: "Exactly one per portal. All admin powers plus: promote/remove admins, transfer ownership, configure visibility + joining + leaderboard privacy, soft-delete/restore/purge portal, export data. High-risk actions require a recently authenticated session."
@end
```

```slc
@block CONTEXT journeys
priority: high
intent: "Canonical end-to-end user journeys"
scope: global
depends_on: none

content:
  owner_setup:
    - "Sign up + verify email"
    - "Create portal (name, slug, icon, cover, accent, visibility, join mode)"
    - "Complete first-time owner setup checklist"
    - "Publish announcements/assignments/resources/media in Edit Mode"
    - "Configure leaderboard privacy + joining method; regenerate class code"
  student_flow:
    - "Sign up + verify email"
    - "Join portal via open join / class code / invitation"
    - "See welcome guide + XP/level"
    - "Open assignment, read exactly what to submit, submit response (text/url/file(s))"
    - "See success state + status; read feedback; resubmit if needs_changes"
    - "On approval: earn XP once, unlock badges, climb leaderboard, see celebration"
  viewer_flow:
    - "Open public/unlisted portal link (no account)"
    - "Read published announcements, view published assignments, open public links/resources/media"
    - "See leaderboard only if owner made it public; cannot submit or edit"
  review_flow:
    - "Admin opens submission, gives written feedback"
    - "Approve → server awards configured XP once (idempotent) → badges evaluated → leaderboard updates"
    - "Or request changes / reject with reason; optional bonus XP with required explanation"
@end
```

```slc
@block CONTEXT non_goals
priority: high
intent: "Explicitly out of scope for the first release"
scope: global
depends_on: none

content:
  non_goals:
    - "live video classes (hosting/embedding a call; a link out to an external meeting is allowed)"
    - "real-time classroom chat"
    - "direct student-to-student messaging"
    - "payment subscriptions"
    - "parent accounts"
    - "school-wide gradebooks"
    - "complex academic grading standards"
    - "per-student attendance tracking (class-level held/cancelled/moved tracking is allowed)"
    - "AI grading"
    - "plagiarism detection"
    - "native mobile apps"
    - "a large plugin system"
    - "a complex global search engine"
  note: "Architect cleanly for future expansion; do not implement speculative features."
@end
```
