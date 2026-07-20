# Frontend CONTRACT — Auth API Consumption (WARM)

```slc
@block CONTRACT auth_api
priority: critical
intent: "How the frontend consumes the Auth API"
scope: file
depends_on: [arch/auth_ui.auth_ui_module]

content:
  mirror_of: "backend_specs/contract/auth_api.auth_api"
  consume:
    - id: AUTH-01
      screen: "signup"
      request: "{ email, password, display_name } validated client-side; submit to signup action."
      response: "show 'verify your email' notice."
      errors: "409 email_in_use → inline; 422 → field errors; 429 → cooldown."
    - id: AUTH-02
      screen: "login"
      request: "{ email, password }"
      response: "redirect to return path or /me."
      errors: "401 → 'email or password is incorrect'; 403 email_not_verified → resend prompt; 429 → cooldown."
    - id: AUTH-03
      screen: "verify callback"
      response: "on success continue to app; on failure show resend."
    - id: AUTH-04
      screen: "forgot_password"
      response: "always 'check your email' (no enumeration)."
    - id: AUTH-05
      screen: "reset_password"
      errors: "400 invalid_token → restart flow; 422 weak_password → inline."
    - id: [AUTH-06, AUTH-07]
      note: "refresh handled by client lib; signout clears session + redirects to /."
    - id: AUTH-08
      screen: "reauth_dialog"
      note: "invoked before high-risk owner actions; on success proceed, else block."
    - id: [AUTH-09, AUTH-10]
      screen: "profile"
      errors: "409 username_taken → inline; 422 → field errors."
    - id: AUTH-11
      note: "Google button shown only when configured."
@end
```
