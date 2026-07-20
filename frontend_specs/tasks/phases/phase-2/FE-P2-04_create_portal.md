```slc
@block TASK FE-P2-04
priority: high
intent: "Create portal wizard with live slug check"
scope: phase-2
estimate: 45
depends_on: [contract/portals_api.portals_api, arch/app_shell.app_shell_module]

content:
  steps:
    - "Build /portals/new wizard: name, slug, description, icon/emoji, cover upload, accent, visibility, join_mode."
    - "Debounced slug availability check (PORTAL-02); create via PORTAL-01."
    - "Show generated class code once with a copy affordance."
acceptance_criteria:
  - "Slug field warns on taken/invalid before submit."
  - "Class code is shown exactly once and is copyable."
  - "Validation errors render inline; creation routes to the new portal."
@end
```
