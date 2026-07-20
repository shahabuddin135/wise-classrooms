```slc
@block TASK FE-P3-03
priority: medium
intent: "Media gallery and accessible viewer"
scope: phase-3
estimate: 45
depends_on: [contract/media_api.media_api, arch/portal_dashboard.portal_dashboard_module]

content:
  steps:
    - "Render MEDIA-01 responsive gallery; lazy-load heavy media; accessible lightbox/viewer."
    - "Embeds render only from stored canonical (allowlisted) sources — never raw iframe HTML."
    - "Provide alt text/captions where available; empty state with admin CTA."
acceptance_criteria:
  - "No user-supplied iframe HTML is ever rendered."
  - "Viewer is keyboard-accessible with focus trapping and escape."
  - "Images optimized; gallery avoids layout shift."
@end
```
