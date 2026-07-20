# Wise Portals — SECURITY

> Security laws for the build. Security is a core product requirement, not a
> cleanup task. This file overrides convenience, speed, and creativity.
> Violations must be explicitly reported. The LLM must refuse to generate
> insecure code. COLD tier — reload when security rules tighten.

## BACKEND RULES

- Enable RLS on every exposed table; scope every policy by active portal
  membership. One portal's rows are never reachable via another portal's IDs.
- Every mutation independently verifies session + role on the server; never
  trust client-sent role, portal_id, XP, submission ownership, or file paths.
- XP/badges are written only by trusted server functions (append-only ledger +
  idempotency keys); students never write them.
- Exactly one active owner per portal (DB constraint). Ownership transfer and
  permanent purge require a recently authenticated session.
- Parameterized DB access only (no string-built SQL). Server generates storage
  keys; private files served via short-lived signed URLs.

## FRONTEND RULES

- Role-based UI is a UX aid only — never a security boundary; the server
  re-authorizes every action.
- Never fetch or render private portal data before access is verified.
- Render user text escaped or via sanitized restricted Markdown; never inject
  raw HTML; embeds only from an allowlist (no arbitrary iframes).
- No secrets or service-role keys in client bundles; open-redirect-safe links.

## API RULES

- `CONTRACT` is authoritative; frontend mirrors it exactly (mismatch →
  `CONTRACT_MISMATCH`).
- Validate all input with shared Zod schemas; return standardized error codes
  (401/403/404/409/422/429/500).
- Enforce object-level authorization (prevent IDOR/BOLA) and reject mass
  assignment (whitelist updatable fields).
- Rate-limit auth, joining, invitation acceptance, submission, and file upload.

```slc
@block SECURITY security
priority: critical
intent: "The security laws every implementation must uphold"
scope: global
depends_on: none

content:
  multi_tenant_isolation:
    - "Every portal-owned table has portal_id; RLS enabled on every exposed table."
    - "Viewers see only published content permitted by portal visibility."
    - "Students access only portals they joined or publicly-shared content."
    - "Students create/read only their own submissions (plus public-safe leaderboard data)."
    - "Admins manage only portals where they are active admins."
    - "Owners retain owner-only permissions."
    - "One portal's content is never reachable via another portal's IDs."
  server_authorization:
    - "Every mutation verifies auth + authorization on the server."
    - "Never trust client-sent: role values, portal_id (without membership check), XP values, submission ownership, or file paths."
    - "Middleware improves UX but sensitive server functions independently verify permission."
  authentication:
    - "email + password, email verification, secure password reset, session refresh, sign out."
    - "optional Google sign-in only if implemented cleanly."
    - "recently-authenticated session required for ownership transfer + permanent deletion."
  input_content_security:
    - "Validate all input with shared Zod schemas."
    - "Protect against SQL injection (parameterized APIs), XSS, unsafe HTML, arbitrary iframes, malicious filenames, path traversal, oversized files, unsupported MIME types, duplicate submissions, broken object-level authorization (BOLA/IDOR), mass assignment, open redirects."
    - "Render user text escaped or as sanitized restricted Markdown — never raw HTML."
  file_security:
    - "Separate logical storage paths by portal and user."
    - "Submission files private; served via short-lived signed URLs after authorization."
    - "Validate size, extension, detected MIME type where possible, and allowed file count."
    - "Use safe generated storage keys, never raw filenames."
  abuse_prevention:
    - "Rate-limit login, signup, password reset, class-code joining, invitation acceptance, submission, file upload, and abusive public reads."
    - "DB constraints + idempotency protection for XP and badge events."
  audit_log:
    - "Record: portal created, settings changed, admin added/removed, ownership transferred, content published/deleted, submission reviewed, XP manually adjusted, portal deleted/restored."
    - "Audit records are not editable by normal portal members."
  data_privacy:
    - "Never expose emails on leaderboards, private submission files to viewers, private feedback to other students, private membership on public pages, internal storage paths, secret keys, or owner-only audit details."
    - "Provide account deletion + portal data export paths."
@end
```

## REDACTION RULES

```slc
@block SECURITY redaction_rules
priority: critical
intent: "What must never appear in committed spec files"
scope: global
depends_on: none

content:
  spec_files_are_public: "SLC spec files are committed to version control. They MUST be free of sensitive data."
  forbidden_in_specs:
    - "Real personal names of admins, developers, or users"
    - "API keys, secrets, tokens, passwords, credentials"
    - "Internal hostnames, IPs, or infrastructure URLs"
    - "PII: real emails, phone numbers, addresses"
  use_instead:
    roles: "{ADMIN}, {DEV_LEAD}, {USER}, {OWNER}, {STUDENT}, {BACKEND_DEV}, {FRONTEND_DEV}"
    env_refs: "{SUPABASE_URL}, {SUPABASE_ANON_KEY}, {SUPABASE_SERVICE_ROLE_KEY}, {DB_HOST}, {API_KEY}, {SECRET}"
  secrets_file: "Real values live in .slc_secrets (gitignored) or environment variables, resolved locally at runtime."
  runner_behavior: "Emit SENSITIVE_DATA_LEAK diagnostic for patterns matching emails, key prefixes (AKIA, sk-), IP addresses, or other credential formats. Treat as a blocker."
@end
```
