# Backend CONTRACT — Guest API (HOT)

```slc
@block CONTRACT guest_api
priority: high
intent: "Let anyone in without an email, and let them keep what they made"
scope: file
depends_on: [plan/phase_18_open_doors.phase_18]

content:
  model: "A guest is a Supabase anonymous user: role 'authenticated', JWT claim is_anonymous = true, no email. profiles.is_guest mirrors auth.users.is_anonymous (migration 0030). Saving the account links an identity to the SAME user id, so every row the guest made stays where it is."

  guards:
    requireParticipant: "Signed in, and either a verified email or a guest. Joining, redeeming invites, poking, uploading and submitting."
    requireSavedAccount: "Signed in, not a guest, email verified. The course agent (API and page); fees set-up (P19); family notes (P20)."
    sql_is_guest: "is_guest() → coalesce((auth.jwt()->>'is_anonymous')::boolean, false). SECURITY DEFINER functions that guests may not use raise SAVE_ACCOUNT."

  operations:
    - id: GUEST-01
      op: "Start as a guest"
      fn: "startGuestAction({ display_name, intent: 'teach' | 'learn' }, next?) -> { next }"
      auth: "nobody signed in (a signed-in caller is sent to /me)"
      rules:
        - "display_name 1-60 characters, trimmed; stored as raw_user_meta_data.display_name so the profile row is named from the start"
        - "Rate limit 60 an hour per IP on top of Supabase's own anonymous sign-in limit"
        - "next: a safe internal path; otherwise /classrooms/new for 'teach' and /me for 'learn'"
      errors: [VALIDATION_ERROR, RATE_LIMITED, GUESTS_OFF]
      note: "GUESTS_OFF (shown as a sentence) when anonymous sign-ins are disabled in the Supabase project"

    - id: GUEST-02
      op: "Save the account with an email"
      fn: "saveAccountAction({ email }) -> { sent: true }"
      auth: "a guest"
      rules:
        - "updateUser({ email }) with the confirmation link pointing at /auth/confirm?next=/settings/account?saved=1"
        - "Until the link is opened the account stays a guest; nothing else changes"
      errors: [FORBIDDEN (not a guest), CONFLICT (email belongs to another account), RATE_LIMITED]

    - id: GUEST-03
      op: "Choose a password after saving"
      fn: "setPasswordAction({ password }) -> void"
      auth: "a saved account whose email is confirmed"
      errors: [FORBIDDEN, VALIDATION_ERROR]

    - id: GUEST-04
      op: "Save with Google (deferred)"
      note: "Not built: Google sign-in is not wired into the app's sign-in screens either (googleSignInAction has no caller), so the project may not have the provider configured. When it is, linkIdentity({ provider: 'google' }) with manual linking enabled saves a guest in one step."

    - id: GUEST-05
      op: "Purge stale guests (owner, SQL only)"
      fn: "purge_stale_guests(p_days int default 30, p_dry_run boolean default true) -> jsonb { candidates, deleted, skipped }"
      auth: "service role / SQL editor only; revoked from anon and authenticated"
      rules:
        - "Only anonymous users created and last seen more than p_days ago"
        - "Never a guest who owns a classroom"
        - "Never a guest who belongs to a classroom owned by a saved account: that teacher's records include them"
        - "One failure (a row something still points at) skips that guest and is counted, it does not abort the run"

  limits:
    - "A guest owns at most one live classroom (trigger portals_guest_limit raises GUEST_LIMIT)"
    - "Guests cannot use the course agent, set up fees, send family notes, transfer ownership or delete permanently (those need a password)"
    - "A guest never holds the admin role and never receives ownership by transfer (trigger members_guest_roles raises GUEST_ROLE), so a co-teacher link or a promotion needs a saved account"
    - "profiles are readable only by the person, people whose membership row they can see, and visitors of a public or unlisted classroom for its teachers (can_see_profile); 0002 had let any signed-in user read every profile"
@end
```
