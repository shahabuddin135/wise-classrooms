# Backend PLAN — Phase 3: Content (WARM)

```slc
@block PLAN phase_3
priority: high
intent: "Announcements, resources, media with publishing and safe embeds"
scope: phase
depends_on: [plan/phase_2_portals.phase_2, arch/content.content_module, contract/announcements_api.announcements_api, contract/resources_api.resources_api, contract/media_api.media_api]

content:
  goal: "Admins publish announcements, resources, and media; viewers/students read only published content per visibility."
  milestones:
    - "M3.1 announcements migration + CRUD + publish/pin/archive (ANN-01..08) — task BE-P3-01"
    - "M3.2 resources migration + CRUD + feature/reorder + signed download (RES-01..07) — task BE-P3-02"
    - "M3.3 media migration + CRUD + allowlisted embed validation + reorder (MEDIA-01..06) — task BE-P3-03"
    - "M3.4 content RLS (published visibility + admin writes) — task BE-P3-04"
  exit_criteria:
    - "Drafts/archived hidden from non-admins."
    - "Only allowlisted embeds accepted; text sanitized."
@end
```
