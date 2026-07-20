# Frontend ARCH — App Shell Module (WARM)

```slc
@block ARCH app_shell_module
priority: critical
intent: "Routing, layouts, providers, data strategy, theming, header, navigation"
scope: file
depends_on: [contract/portals_api.portals_api, CONSTRAINTS.constraints]

content:
  routes:
    - "/ — minimal landing page"
    - "/login, /signup, /verify, /forgot-password, /reset-password — auth (public)"
    - "/portals/new — create portal (protected)"
    - "/p/[portalSlug] — the single responsive dashboard (public/member per visibility)"
    - "/p/[portalSlug]/join — join flow (protected)"
    - "/p/[portalSlug]/settings — owner/admin settings (protected)"
    - "/me — profile, badges, account (protected)"
    - "/not-found, /unauthorized, /error — status routes"
  data_strategy:
    - "Public/unlisted portal content server-rendered (RSC) for fast first load + SEO control (unlisted = noindex)."
    - "Private data fetched only after server verifies access (no pre-fetch)."
    - "Mutations via server actions/route handlers from the contract; optimistic UI only where rollback is safe."
  state:
    server_cache: "RSC + revalidation for read data."
    client_state: "form state (React Hook Form), edit-mode toggles, notification badge, celebration queue."
  theming:
    - "Light theme base; per-portal accent applied via CSS variables with enforced contrast."
    - "Reduced-motion respected globally."
  layout_components:
    portal_header: "small Wise Portals brand + large portal name (dominant) + icon + description + membership state + Join/Share + student XP/level + Manage/Edit for admins."
    section_nav: "sticky navigator (Home, Announcements, Assignments, Resources, Media, Leaderboard) with icon+label; mobile = horizontal scroller or bottom nav; smooth scroll/filter."
  boundaries:
    - "No client component holds secrets; service-role never reaches the browser."
    - "Role-based UI is a UX aid only; server always re-checks authorization."
@end
```
