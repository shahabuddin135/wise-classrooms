```slc
@block TASK BE-P8-05
priority: critical
intent: "Fix the access-control and redirect flaws found in the R2 codebase audit"
scope: phase-8
depends_on: BE-P8-04

content:
  findings_fixed:
    - id: S1
      severity: high
      issue: "Submission file keys were stored as the browser sent them, and downloads signed whatever key a row held. submit_assignment is directly callable, so a student could record a classmate's key (or any private-bucket object) and get a signed link to it."
      fix:
        - "src/lib/storage-paths.ts isOwnSubmissionPath — the one definition of a key a student may use"
        - "getSubmissionFileUrlAction refuses to sign a key outside the submitter's own folder and audits the attempt — covers rows written before the fix"
        - "submitAssignmentAction verifies ownership, that the object exists, and its REAL size via the Storage API; the browser-declared size is discarded"
        - "migration 0022 enforces key ownership, file count and extension inside submit_assignment, so direct calls can't skip it"
      evidence: "Production scan: all 62 existing submission_files are well-formed and owned — not exploited. 0022 verified in Postgres: classmate, cross-portal, cross-assignment, traversal and arbitrary keys all raise; rejected calls write nothing; legitimate keys still work."
      deliberately_not_done: "0022 does not read storage.objects (owned by the storage admin role, RLS on); whether the definer bypasses that RLS can't be verified from the repo and a wrong guess would break every file submission. Existence + real size stay in the app layer as service_role."
    - id: S2
      severity: medium
      issue: "Open redirect: the next-path filter startsWith('/') && !startsWith('//') lets /\\evil.com through, and new URL() resolves it to https://evil.com — a post-login phishing redirect."
      fix: "src/lib/safe-redirect.ts safeInternalPath resolves the path and accepts it only if it stays on-origin; replaces the filter at all six sites (login, signup, verify, auth callback, auth confirm, signup confirmation)."
    - id: S3
      severity: low
      issue: "portal_poke_counts returned teacher ids and poke counts for any portal, private ones included."
      fix: "migration 0022 gates it on portal_published_readable"
    - id: S4
      severity: low
      issue: "checkSlugAction: exported, unauthenticated, admin client, no rate limit — and unused."
      fix: "removed; create_portal already rejects taken slugs"
  audited_and_sound:
    - "Every non-auth server action verifies identity/role (content and assignment actions via assertAdmin)"
    - "award_xp, evaluate_badges, check_rate_limit have EXECUTE revoked — students cannot self-award XP"
    - "handle_new_user is a trigger function (not directly callable); invite_info is token-gated by design"
@end
```
