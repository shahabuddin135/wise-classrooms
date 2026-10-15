```slc
@block TASK BE-P18-02
priority: critical
intent: "A guest id that becomes a real account without moving a row"
scope: phase-18
depends_on: [contract/guest_api.guest_api]
estimate: 240

content:
  - "Migration 0030: handle_new_user falls back to 'Guest' when there is no email or name; profiles.is_guest + insert/update triggers from auth.users.is_anonymous; is_guest(); portals_guest_limit trigger; purge_stale_guests() with the four protections in GUEST-05"
  - "permissions.ts: isGuest(user), requireParticipant(), requireSavedAccount(); guards.ts: requireParticipantOrRedirect()"
  - "requireVerified → requireParticipant in portals (create), members (join, accept), invites (create, redeem), pokes, submissions (upload, submit)"
  - "actions/guest.ts: startGuestAction, saveAccountAction, setPasswordAction, linkGoogleAction"
  - "Agent: /api/assistant and /api/assistant/actions answer 403 to guests; the agent page says how to save"
  - "createPortalAction maps GUEST_LIMIT to a sentence"

acceptance_criteria:
  - "0030 applies cleanly after 0001-0029 in PGlite; a user with no email gets a 'Guest' profile; is_guest flips on conversion; a guest's second classroom is refused; purge deletes only an idle guest with no footprint and skips the protected cases"
  - "guest.test.ts: start validates the name and next, refuses when signed in, maps the Supabase 'anonymous sign-ins are disabled' error; save refuses a non-guest and maps an email conflict"
  - "permissions: requireParticipant admits a guest and a verified user, refuses an unverified email; requireSavedAccount refuses a guest"
@end
```
