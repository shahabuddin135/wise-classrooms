```slc
@block TASK BE-P9-02
priority: high
intent: "Turn the one long portal page into a navigable classroom: sidebar, breadcrumbs, a page per section and per class"
scope: phase-9
depends_on: BE-P9-01

content:
  routes:
    portal: "/p/[slug] overview · /classes · /classes/[classId] · /assignments · /announcements · /resources · /media · /leaderboard · /members (admin) · /settings (admin; owner-only sections gated) · /a/[id] · /a/[id]/review (admin) · /join"
    account: "(account) route group, same shell: /me · /portals/new · /settings/profile|appearance|account · /developer (superadmin)"
    legacy: "/p/[slug]/manage?tab= redirects to members/settings, so old bookmarks and notifications still land"
    deviation: "Roadmap named the class page /c/[classId]; it is /classes/[classId] so the breadcrumb trail and the URL read the same"
  shell:
    - "src/components/shell/portal-sidebar.tsx: collapsible to icons (Ctrl/Cmd+B), a sheet on phones, classroom switcher, student level summary"
    - "src/components/shell/account-sidebar.tsx: classrooms list, account sections, developer console"
    - "src/components/shell/page-header.tsx: PageHeader (server-rendered breadcrumbs, so dynamic titles are right on first paint), Panel, EmptyState"
    - "src/lib/portal-nav.ts: the one definition of sections and who sees them (tested)"
  editing:
    - "Admins create and edit content in a sheet on the page where it lives; the ··· row menu has edit, publish/unpublish, close/reopen, move to class and delete"
    - "Destructive actions confirm with an AlertDialog that states what is kept (e.g. deleting an assignment deletes submissions but keeps XP)"
  lists: "Paged server-side (src/lib/data/paging.ts, 20 per page, 12 for media) so pages stay the same size however much a class accumulates"
@end
```
