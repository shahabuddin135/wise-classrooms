# Frontend PLAN — Phase 3: Content Sections (WARM)

```slc
@block PLAN phase_3
priority: high
intent: "Announcements, resources, media sections"
scope: phase
depends_on: [plan/phase_2_portal_shell.phase_2, contract/announcements_api.announcements_api, contract/resources_api.resources_api, contract/media_api.media_api]

content:
  goal: "Members and permitted viewers browse announcements, resources, and media with filters and safe rendering."
  milestones:
    - "M3.1 announcements section (pinned-first, importance badges) (ANN-01/02) — task FE-P3-01"
    - "M3.2 resources section (categories, featured, SafeExternalLink, signed download) (RES-01/07) — task FE-P3-02"
    - "M3.3 media gallery + accessible viewer (allowlisted embeds, lazy-load) (MEDIA-01) — task FE-P3-03"
  exit_criteria:
    - "Only published content shown to non-admins; empty states present."
    - "External links warn; embeds render only from stored canonical sources."
@end
```
