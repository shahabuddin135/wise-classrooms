```slc
@block TASK FE-P0-03
priority: critical
intent: "App shell: layouts, providers, routing, session guards"
scope: phase-0
estimate: 45
depends_on: [arch/app_shell.app_shell_module, contract/auth_api.auth_api]

content:
  steps:
    - "Implement route map + layouts (public, protected, portal)."
    - "Add providers (session, toast, notification badge, celebration queue)."
    - "Implement server-side session guards; unauthenticated → /login with return path."
    - "Wire status routes: not-found, unauthorized, error."
acceptance_criteria:
  - "Protected routes are inaccessible without a session."
  - "Layouts keep the portal name dominant and brand small."
  - "No client provider holds secrets."
@end
```
