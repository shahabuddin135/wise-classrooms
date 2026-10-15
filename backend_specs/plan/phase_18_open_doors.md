# Backend PLAN — Phase 18: Open doors (the name, and guests)

> Phases 18 to 21 turn the classroom into one clear product: a teacher can start
> in seconds, run classes, attendance and fees, and every family hears the truth
> about their child every week. Decisions: MEMORY D45 (the weekly family note),
> D46 (guests), D47 (fees), D48 (the name). Approved by the owner 2026-10-10.

## Why this order

The weekly note (P20) reports attendance (P17, built) and fees (P19), so both
land first. Guests (P18) come before everything else because they change who can
reach a page at all: every guard written after this phase has to know whether
the caller is a guest, a saved account, or nobody. The landing page (P21) goes
last so it describes features that exist.

```
P17 attendance ─┐
P18 name + guests ──► P19 fees ──► P20 the weekly round ──► P21 front door
```

## Research behind D45 (2026-10-10)

- Google Classroom flags students who may need help (Analytics tab, June 2025),
  for teachers only, on the paid Education Plus licence:
  https://workspaceupdates.googleblog.com/2025/06/new-class-analytics-and-insights-in-google-classroom.html
- Guardian summaries are email-only, off by default, show no grades and need
  Workspace accounts: https://support.google.com/edu/classroom/answer/6388136
- No built-in attendance; the main add-on is being retired in 2026:
  https://workspace.google.com/marketplace/app/attendance_taker_for_classroom/1023146265808
- Weekly automated texts to parents: course failures down 28%, attendance up 12%
  (Bergman and Chan, J. Human Resources):
  https://povertyactionlab.org/media/file-research-paper/leveraging-parents-impact-high-frequency-information-student-achievement
- One individual sentence a week from teacher to parent: failure to earn credit
  15.8% to 9.3%, mainly fewer dropouts; "what to improve" beat praise
  (Kraft and Rogers 2015):
  https://annenberg.brown.edu/publications/underutilized-potential-teacher-parent-communication-evidence-field-experiment
- Parents underestimate absences by about half; telling them the real total cut
  chronic absence by over 10% (Rogers and Feller 2018, Nature Human Behaviour):
  https://toddrogers.scholars.harvard.edu/publications/reducing-student-absences-scale-targeting-parents-misbeliefs
- Classplus grew on two tutor pains, WhatsApp chaos and fee leakage:
  https://kr-asia.com/classplus-keeps-indian-tutors-entrepreneurial-dreams-alive-startup-stories
- Supabase anonymous sign-ins (is_anonymous claim, linking, cleanup):
  https://supabase.com/docs/guides/auth/auth-anonymous

```slc
@block PLAN phase_18
priority: high
intent: "Call the product Wise Classroom everywhere a person looks, and let anyone in without an email"
scope: global
depends_on: [plan/phase_17_attendance.phase_17]

content:
  delivers:
    - id: name
      what: "Wise Classroom in every title, email, manifest and sentence; 'portal' gone from user-facing text (D48)"
      how:
        - "src/lib/brand.ts holds the name; layout metadata, manifest, emails, unsubscribe page, sidebars and the landing page read it"
        - "Create page moves to /classrooms/new; /portals/new redirects there permanently so old links and the PWA keep working"
        - "Toasts and errors that said 'portal' say 'classroom'"
        - "Unchanged on purpose: the portals table, portal_id, /p/{slug}, the repository and package names"
    - id: guests
      what: "Supabase anonymous sign-ins as guest accounts (D46)"
      how:
        - "Migration 0030: handle_new_user no longer fails for a user with no email (it inserted NULL into a NOT NULL column); profiles.is_guest kept in step with auth.users.is_anonymous by triggers; is_guest() reads the JWT claim; a guest owns at most one live classroom (trigger on portals); purge_stale_guests(days, dry_run), service-role only, never scheduled by the app"
        - "requireParticipant(): a verified email or a guest. Replaces requireVerified on joining, invites, pokes, uploads and submitting, which guests may do"
        - "requireSavedAccount(): signed in, not a guest, email verified. Guards the course agent now, and fees set-up and family notes in P19/P20"
        - "startGuestAction(name, intent): rate-limited per IP, signs in anonymously with the name as display_name"
        - "saveAccountAction(email): links an email to the same user id and sends the confirmation; setPasswordAction(password) in the hour after it is confirmed. Google linking is deferred (no Google sign-in in the app yet)"
        - "A guest is never a co-teacher and never receives a classroom by transfer (members_guest_roles); profiles readable only by co-members and visitors of a visible classroom's teachers (can_see_profile), because a free guest login would otherwise read every student's name and last-seen time"
        - "Guests are told what they are: a 'Guest' pill in the top bar that leads to saving, a warning before signing out, and a 'Guest' tag where teachers see names"

  owner_steps:
    - "Apply migration 0030"
    - "Supabase dashboard: Authentication, Sign In / Providers, turn on 'Allow anonymous sign-ins'"
    - "Authentication, Rate Limits: anonymous sign-ins default to 30 an hour per IP; raise it if a whole class joins from one network"
    - "Optional: Authentication, enable manual linking, so a guest can save with Google"
    - "Optional: run or schedule select * from purge_stale_guests(30, false) (dry run is the default)"

  deliberately_not:
    - "No CAPTCHA yet: turning it on in Supabase applies to every sign-in and sign-up form, which would need Turnstile on all of them. The per-IP limits stand in until then"
    - "No automatic merge when a guest saves with an email that already has an account: the guest is told, and their work stays with the guest account"

  done_when: "A visitor becomes a guest in one step, joins a class, submits work and checks in; saving keeps every row; the agent and later fees refuse guests with a sentence that says how to save; tsc, lint and the suite green; 0030 verified in PGlite"
@end
```
