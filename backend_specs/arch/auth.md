# Backend ARCH — Auth Module (WARM)

```slc
@block ARCH auth_module
priority: critical
intent: "Identity, profiles, sessions, and email verification"
scope: file
depends_on: [SECURITY.security]

content:
  identity_source: "Supabase Auth owns auth.users (email, password, verification, sessions). App data mirrors only a public profile."
  data_model:
    profiles:
      - id: "uuid pk — equals auth.users.id (FK, on delete cascade)"
      - display_name: "text not null"
      - username: "text unique nullable  # nickname/handle"
      - avatar_url: "text nullable  # public bucket path or external"
      - created_at: "timestamptz not null default now()"
      - updated_at: "timestamptz not null default now()"
  flows:
    signup: "Supabase Auth signUp → send verification email → on first login create profiles row (trigger or server action) with default display_name."
    login: "email+password; issue Supabase session; refresh handled by supabase-js."
    verification: "email_verified required before joining a portal or submitting."
    reset: "secure password reset via Supabase recovery flow."
    reauth: "high-risk owner actions require a session authenticated within a recent window (re-enter password)."
    signout: "sign out current device."
    oauth: "optional Google sign-in; only if cleanly configured."
  boundaries:
    - "profiles never stores email (PII) beyond what Supabase Auth holds; leaderboards read display_name/username only."
    - "Server derives current user from the Supabase session, never from client-supplied user_id."
  rls:
    - "profiles: a user may read any profile's public fields needed for display; may update only their own row."
  depends_used_by:
    - "portals.portals_module (owner_id, membership references profiles.id)"
@end
```
