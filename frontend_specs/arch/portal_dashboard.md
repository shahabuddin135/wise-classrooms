# Frontend ARCH — Portal Dashboard Module (WARM)

```slc
@block ARCH portal_dashboard_module
priority: critical
intent: "The single responsive dashboard page and its sections"
scope: file
depends_on: [contract/portals_api.portals_api, contract/announcements_api.announcements_api, contract/resources_api.resources_api, contract/media_api.media_api, arch/app_shell.app_shell_module]

content:
  page: "/p/[portalSlug] — one page; sections anchored + filterable; membership/visibility gate content."
  sections:
    home: "portal summary, quick links, pinned announcements, progress snapshot for signed-in students."
    announcements: "ANN-01 list; pinned-first; importance badges (normal/important/urgent, calm styling); newest first."
    assignments: "ASGN-01 list with filters (active/completed/needs changes/closed) + search; student status per card."
    resources: "RES-01 list; category filters; featured; external-link 'leaves the portal' indicator; safe open."
    media: "MEDIA-01 responsive gallery; accessible viewer; allowlisted embeds only; lazy-load heavy media."
    leaderboard: "GAME-03 weekly/all-time; top 3 + my position; privacy + name mode honored; compact on mobile."
  membership_states:
    viewer: "read permitted published content; Join/Share CTA; no submit/edit."
    student: "member content + submission entry points + progress."
    admin_owner: "adds Edit/Manage affordances (module: admin_ui)."
  performance:
    - "Server-render public content; paginate/progressively load long lists; optimize images; prevent layout shift."
    - "Skeletons for loading; explicit empty states per section; retry on failed loads."
  boundaries:
    - "Private portal content never rendered to unauthorized viewers."
    - "Search/filter operate on already-permitted data only."
@end
```
