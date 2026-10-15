```slc
@block TASK BE-P18-01
priority: high
intent: "Wise Classroom in everything a person sees"
scope: phase-18
depends_on: [plan/phase_18_open_doors.phase_18]
estimate: 60

content:
  - "src/lib/brand.ts: BRAND.name, BRAND.tagline; read by layout metadata, manifest, install prompt, sidebars, footer, privacy page, email template, unsubscribe page, assistant prompt"
  - "/classrooms/new is the create page; /portals/new redirects to it (308) from next.config so shared links and old installs keep working"
  - "User-facing 'portal' becomes 'classroom' in pages, toasts and action errors"
  - "Internal names unchanged: tables, portal_id, /p/{slug}, repository, package"

acceptance_criteria:
  - "grep for user-facing 'portal' and 'Wise Portals' in src finds only identifiers, comments and the redirect"
  - "brand test: metadata and manifest use BRAND.name"
@end
```
