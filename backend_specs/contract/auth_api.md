# Backend CONTRACT — Auth API (WARM)

```slc
@block CONTRACT auth_api
priority: critical
intent: "Authentication, verification, password reset, session, profile endpoints"
scope: file
depends_on: [arch/auth.auth_module, SECURITY.security]

content:
  endpoints:
    - id: AUTH-01
      op: "Sign up"
      method: "POST /api/auth/signup (or server action)"
      auth: "none"
      rate_limited: true
      request: "{ email: string, password: string(min 8), display_name: string }"
      response: "201 { user_id, email_verification_sent: true }"
      errors: [409 email_in_use, 422 VALIDATION_ERROR, 429 RATE_LIMITED]
      notes: "Creates auth.users via Supabase; sends verification email; profiles row created on first authenticated request."

    - id: AUTH-02
      op: "Log in"
      method: "POST /api/auth/login"
      auth: "none"
      rate_limited: true
      request: "{ email, password }"
      response: "200 { user_id, session } (session set via secure cookie)"
      errors: [401 invalid_credentials, 403 email_not_verified, 429 RATE_LIMITED]

    - id: AUTH-03
      op: "Verify email"
      method: "GET /api/auth/verify?token=... (Supabase callback)"
      auth: "none"
      request: "verification token"
      response: "302 redirect to app with verified session"
      errors: [400 invalid_or_expired_token]

    - id: AUTH-04
      op: "Request password reset"
      method: "POST /api/auth/reset-request"
      auth: "none"
      rate_limited: true
      request: "{ email }"
      response: "200 { sent: true }  # always generic to avoid user enumeration"
      errors: [429 RATE_LIMITED]

    - id: AUTH-05
      op: "Confirm password reset"
      method: "POST /api/auth/reset-confirm"
      auth: "recovery token"
      request: "{ token, new_password }"
      response: "200 { ok: true }"
      errors: [400 invalid_token, 422 weak_password]

    - id: AUTH-06
      op: "Refresh session"
      method: "handled by supabase-js"
      auth: "refresh token"
      response: "renewed session"

    - id: AUTH-07
      op: "Sign out"
      method: "POST /api/auth/signout"
      auth: "session"
      response: "200 { ok: true }"

    - id: AUTH-08
      op: "Reauthenticate (for high-risk actions)"
      method: "POST /api/auth/reauth"
      auth: "session"
      request: "{ password }"
      response: "200 { reauth_at: iso8601 }"
      errors: [401 invalid_credentials]
      notes: "Marks session recently-authenticated; required by PORTAL transfer/purge."

    - id: AUTH-09
      op: "Get current profile"
      method: "GET /api/me"
      auth: "session"
      response: "200 { id, display_name, username, avatar_url }"
      errors: [401 UNAUTHENTICATED]

    - id: AUTH-10
      op: "Update profile"
      method: "PATCH /api/me"
      auth: "session"
      request: "{ display_name?, username?, avatar_upload? }"
      response: "200 { profile }"
      errors: [409 username_taken, 422 VALIDATION_ERROR]

    - id: AUTH-11
      op: "Optional Google sign-in"
      method: "GET /api/auth/oauth/google"
      auth: "none"
      response: "302 OAuth flow → session"
      notes: "Only if cleanly configured; otherwise omitted."
@end
```
