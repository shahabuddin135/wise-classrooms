# Frontend ARCH — Index (HOT)

> Router for frontend architecture modules. Derived from backend CONTRACT.
> The frontend never invents endpoints; it consumes the backend contract.

```slc
@block INDEX arch_index
priority: critical
intent: "Frontend architecture module router"
scope: file
depends_on: none

read_order:
  - arch/app_shell.app_shell_module
  - arch/auth_ui.auth_ui_module
  - arch/portal_dashboard.portal_dashboard_module
  - arch/assignments_ui.assignments_ui_module
  - arch/gamification_ui.gamification_ui_module
  - arch/admin_ui.admin_ui_module
  - arch/shared_ui.shared_ui_module
failure_if_skipped: false

content:
  modules:
    - file: "arch/app_shell.md"
      summary: "routing map, layouts, providers, RSC/data strategy, theming/accent, portal header, section navigator."
    - file: "arch/auth_ui.md"
      summary: "signup/login/verify/reset/reauth screens + session-aware guards."
    - file: "arch/portal_dashboard.md"
      summary: "single-page dashboard: home, announcements, assignments, resources, media, leaderboard sections."
    - file: "arch/assignments_ui.md"
      summary: "assignment cards, submission form + history, admin review UI, status display."
    - file: "arch/gamification_ui.md"
      summary: "XP/level/progress, badges, leaderboard, restrained celebrations, reduced-motion."
    - file: "arch/admin_ui.md"
      summary: "Edit Mode (slide-overs/inline), owner settings, member management, audit view, preview-as."
    - file: "arch/shared_ui.md"
      summary: "reusable components, loading/empty/error/404/unauthorized/offline states, onboarding/tooltips, accessibility."
  principles:
    - "Portal name dominates; Wise Portals brand stays small (brand hierarchy)."
    - "RSC for public/read content; client components only where interactivity requires."
    - "Never fetch private portal data before access is verified (mirror D12)."
    - "All statuses show color + icon + text; honor reduced-motion; WCAG 2.2 AA."
  contract_source: "frontend_specs/contract/* mirrors backend_specs/contract/*; any divergence is a CONTRACT_MISMATCH."
@end
```
