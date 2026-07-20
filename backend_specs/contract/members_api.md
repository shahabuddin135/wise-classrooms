# Backend CONTRACT — Members API (WARM)

```slc
@block CONTRACT members_api
priority: critical
intent: "Joining, invitations, role management, membership lifecycle"
scope: file
depends_on: [arch/portals.portals_module, SECURITY.security]

content:
  endpoints:
    - id: MEMBER-01
      op: "Join portal (open or code)"
      method: "POST /api/portals/:slug/join"
      auth: "session (verified email)"
      rate_limited: true
      request: "{ code?: string }  # required when join_mode='code'"
      response: "200 { membership }"
      errors: [403 join_disabled, 401 UNAUTHENTICATED, 409 already_member, 422 invalid_code, 429 RATE_LIMITED]
      notes: "Code compared against join_code_hash; brute-force protected."

    - id: MEMBER-02
      op: "Regenerate class code"
      method: "POST /api/portals/:id/code/regenerate"
      auth: "session + admin/owner"
      response: "200 { class_code }  # plaintext once; hash stored"
      side_effects: "audit portal.settings_changed."

    - id: MEMBER-03
      op: "Invite member"
      method: "POST /api/portals/:id/invitations"
      auth: "session + admin/owner"
      rate_limited: true
      request: "{ email or user_id, role: 'student'|'admin' }  # admin invites require owner"
      response: "201 { invitation }"
      errors: [403 FORBIDDEN, 409 already_member]

    - id: MEMBER-04
      op: "Accept invitation"
      method: "POST /api/invitations/:token/accept"
      auth: "session (verified email)"
      rate_limited: true
      request: "{}"
      response: "200 { membership }"
      errors: [400 invalid_or_expired, 429 RATE_LIMITED]

    - id: MEMBER-05
      op: "List members"
      method: "GET /api/portals/:id/members"
      auth: "session + admin/owner"
      response: "200 { members: [{ user_id, display_name, role, status, joined_at }] }"
      notes: "No email addresses returned."

    - id: MEMBER-06
      op: "Change member role"
      method: "PATCH /api/portals/:id/members/:userId/role"
      auth: "session + owner (admin↔student by admin only for students)"
      request: "{ role: 'admin'|'student' }"
      response: "200 { membership }"
      errors: [403 FORBIDDEN, 409 cannot_change_owner]
      side_effects: "audit admin.added / admin.removed."

    - id: MEMBER-07
      op: "Suspend / reactivate member"
      method: "PATCH /api/portals/:id/members/:userId/status"
      auth: "session + admin/owner"
      request: "{ status: 'active'|'suspended' }"
      response: "200 { membership }"
      errors: [403 FORBIDDEN, 409 cannot_suspend_owner]

    - id: MEMBER-08
      op: "Leave portal"
      method: "POST /api/portals/:id/leave"
      auth: "session + member"
      response: "200 { ok: true }"
      errors: [403 leave_restricted, 409 owner_must_transfer_first]

    - id: MEMBER-09
      op: "Set leaderboard nickname"
      method: "PATCH /api/portals/:id/members/me/nickname"
      auth: "session + member"
      request: "{ nickname }"
      response: "200 { membership }"
      notes: "Only meaningful when leaderboard_name_mode='nickname'."
@end
```
