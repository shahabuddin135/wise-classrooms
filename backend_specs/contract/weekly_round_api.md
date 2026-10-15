# Backend CONTRACT — Weekly round API (HOT)

```slc
@block CONTRACT weekly_round_api
priority: critical
intent: "A note to every family every week, and a link that shows the record"
scope: file
depends_on: [plan/phase_20_weekly_round.phase_20]

content:
  tables:
    weekly_notes: "id, portal_id, user_id (student), week_start (Monday, classroom time), body, status (sent|skipped), channel (whatsapp|copied|null), signals (jsonb snapshot), created_by, created_at, updated_at; unique per classroom, student and week"
    family_links: "id, portal_id, user_id (student), token_hash (sha256 hex, unique), created_by, created_at, revoked_at, last_opened_at"
  rls:
    weekly_notes: "select: the student's own rows with status 'sent', or any row of a classroom you teach. No write policy."
    family_links: "select: teachers of the classroom. No write policy."

  operations:
    - id: WEEK-01
      op: "Record a note sent, copied or skipped"
      fn: "weekly_note_save(p_portal, p_user, p_week_start, p_body, p_status, p_channel, p_signals) -> weekly_notes"
      auth: "admin or owner, saved account"
      rules:
        - "p_week_start must be a Monday within a week of today"
        - "The student must be an active member; one row per week, updated if sent again"
      errors: [UNAUTHENTICATED, FORBIDDEN, SAVE_ACCOUNT, NOT_MEMBER, BAD_WEEK, INVALID_NOTE]
    - id: WEEK-02
      op: "Create a family link"
      fn: "family_link_create(p_portal, p_user, p_id, p_token_hash) -> family_links"
      auth: "admin or owner, saved account"
      rules: ["Revokes the student's previous link", "The server makes the token as HMAC(server key, link id) and sends only its SHA-256 hash, so it can rebuild the URL for next week's note while the database never holds a working token", "If the server key changes, the stored hash no longer matches and the page offers a new link; links already sent keep working"]
      errors: [FORBIDDEN, SAVE_ACCOUNT, NOT_MEMBER, BAD_TOKEN]
    - id: WEEK-03
      op: "Revoke a family link"
      fn: "family_link_revoke(p_portal, p_user) -> integer"
      auth: "admin or owner"
    - id: WEEK-04
      op: "Read the family report"
      fn: "family_report(p_token_hash) -> jsonb | null"
      auth: "anyone holding a live link (anon and authenticated may call it)"
      rules:
        - "Null for an unknown, revoked or malformed hash, or when the student has left the classroom"
        - "Returns only that student's facts: first name, classroom, attendance for the last 8 held classes, work due in the last 6 weeks with handed-in status, quizzes passed, open fees, the last 4 sent notes"
        - "Stamps last_opened_at"

  actions:
    - "saveWeeklyNoteAction(portalId, {user_id, week_start, body, status, channel, signals})"
    - "createFamilyLinkAction(portalId, userId) -> { url } (token = first 32 base64url chars of HMAC-SHA256(key, 'family-link:' + id); key from FAMILY_LINKS_SECRET or derived from the Supabase secret key with HKDF)"
    - "revokeFamilyLinkAction(portalId, userId)"
  reads:
    - "getWeekRound(portalId, timeZone): window, students with signals, triage, draft notes, this week's saved rows, link presence"
    - "getMyLatestNote(portalId, userId): the student's newest sent note from the last 14 days, or null"
  route: "/r/{token}: hashes the token, calls family_report, renders it; noindex, no-store, rate-limited 60 an hour per IP"
@end
```
