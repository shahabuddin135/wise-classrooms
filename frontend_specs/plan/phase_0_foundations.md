# Frontend PLAN — Phase 0: Foundations (WARM)

```slc
@block PLAN phase_0
priority: critical
intent: "Design system, shared UI + states, app shell, API client"
scope: phase
depends_on: [arch/app_shell.app_shell_module, arch/shared_ui.shared_ui_module, CONSTRAINTS.constraints]

content:
  goal: "A themed component library, app shell, routing, and a typed API/action client with consistent error/loading handling."
  milestones:
    - "M0.1 design tokens (light theme, accent variables, contrast, reduced-motion) + shadcn/ui setup — task FE-P0-01"
    - "M0.2 shared components + all states (loading/empty/error/404/unauthorized/offline) + StatusPill/SafeExternalLink/SanitizedMarkdown — task FE-P0-02"
    - "M0.3 app shell: layouts, providers, route map, session-aware guards — task FE-P0-03"
    - "M0.4 API/server-action client with Zod + contract error mapping — task FE-P0-04"
  exit_criteria:
    - "Every contract error code maps to a defined UI treatment."
    - "Reduced-motion + AA contrast honored by base components."
@end
```
