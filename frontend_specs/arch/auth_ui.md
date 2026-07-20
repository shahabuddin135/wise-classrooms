# Frontend ARCH — Auth UI Module (WARM)

```slc
@block ARCH auth_ui_module
priority: high
intent: "Authentication screens and session-aware guards"
scope: file
depends_on: [contract/auth_api.auth_api, arch/shared_ui.shared_ui_module]

content:
  screens:
    signup: "email, password, display_name; plain-language validation; consumes AUTH-01; shows verification notice."
    login: "email/password; AUTH-02; friendly errors; link to reset."
    verify_notice: "email verification pending + resend."
    forgot_password: "email → AUTH-04; always shows generic 'check your email'."
    reset_password: "token + new password → AUTH-05."
    reauth_dialog: "password prompt for high-risk actions → AUTH-08; reused by settings."
    profile: "get/update via AUTH-09/10; avatar upload; username uniqueness feedback."
  guards:
    - "Server-side session check gates protected routes; unauthenticated → /login with return path."
    - "Unverified users see a persistent 'verify email' banner and are blocked from join/submit."
  ux:
    - "One-hand mobile friendly; large touch targets; visible focus states."
    - "Error copy is plain and non-alarming ('That password didn't match')."
  boundaries:
    - "Never store passwords/tokens in client state beyond the form lifecycle."
@end
```
