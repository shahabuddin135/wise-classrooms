```slc
@block TASK BE-P0-01
priority: critical
intent: "Scaffold the Next.js app with TS strict, Tailwind, and shadcn/ui"
scope: phase-0
estimate: 45
depends_on: [CONSTRAINTS.constraints]

content:
  steps:
    - "Create Next.js App Router project, TypeScript strict mode."
    - "Install + configure Tailwind CSS and shadcn/ui (light theme base tokens, accent scaffolding)."
    - "Set up base layout, fonts, global styles, reduced-motion baseline."
    - "Add project scripts (dev, build, lint, typecheck, test)."
acceptance_criteria:
  - "App builds and runs locally with strict TS and zero type errors."
  - "Tailwind + shadcn/ui components render; light theme + accent token wired."
  - "Lint + typecheck scripts pass in CI-style run."
@end
```
