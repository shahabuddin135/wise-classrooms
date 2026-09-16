```slc
@block TASK BE-P9-04
priority: critical
intent: "Second security and permissions pass over every screen and action the redesign touched"
scope: phase-9
depends_on: BE-P9-03

content:
  findings_fixed:
    - id: S5
      severity: medium
      issue: "Co-teacher invite tokens were readable by every admin (RLS invites_select = is_active_admin). Creating a co-teacher link is owner-only, but any admin could read an owner's link and use it to add more co-teachers."
      fix:
        - "migration 0022 (S4 section): invites_select = owner, or admin AND role = 'student'"
        - "listInvites filters admin links for non-owners (effective before 0022 is applied)"
        - "revokeInviteAction: non-owners can only revoke student links"
    - id: S6
      severity: medium
      issue: "No security headers: pages (including account deletion and class settings) could be framed by another site (clickjacking); no nosniff or referrer policy."
      fix: "next.config.ts headers(): CSP frame-ancestors 'none' + object-src 'none' + base-uri 'self' + form-action 'self'; X-Frame-Options DENY; nosniff; strict-origin-when-cross-origin; Permissions-Policy; HSTS"
      not_done: "A script-src CSP needs nonces for the inline theme script and an allowlist of every media host; out of scope"
    - id: S7
      severity: low
      issue: "Submission and attachment URLs used z.string().url(), which accepts javascript: and data: URLs. Rendering went through SafeExternalLink (http/https only), so not exploitable, but one careless <a href> away."
      fix: "Shared httpUrl schema in validation/common.ts (http/https, ≤2048 chars) used by content, assignments, submissions and badge icons"
    - id: S8
      severity: low
      issue: "Notification links: a stored payload url was trusted if it started with '/', which lets //host and /\\host through (open redirect)."
      fix: "notificationRoute passes stored urls through safeInternalPath; payload ids are UUID-checked before they become path segments (tested)"
    - id: S9
      severity: low
      issue: "changeRoleAction/setMemberStatusAction on a non-member did nothing but still wrote an audit row and notified that user id."
      fix: "Both return NOT_FOUND unless the target is a member of the portal"
  bugs_fixed:
    - "Saving a class's name/description sent accent: null and wiped the class accent colour every time"
    - "The class countdown received a function prop from server pages, which throws in production RSC rendering (overview and classes pages errored for visitors); now a string base path"
    - "Notifications baked their route in at send time, so every notification sent before the redesign pointed at /p/x#section anchors that no longer exist. Routes are now resolved when read; legacy stored links are re-routed"
    - "Notification bell kept its first unread count forever (state initialised from props once in a layout that never remounts)"
    - "Members list and settings used locale-default date formatting (hydration mismatch)"
    - "Landing page referenced --font-poppins/--font-playfair after the fonts were removed; now loaded on that page only"
  verification: "typecheck, lint, vitest (all suites), production build, header check via curl"
@end
```
