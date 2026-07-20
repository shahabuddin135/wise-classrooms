# Backend PLAN — Phase 0: Foundations (WARM)

```slc
@block PLAN phase_0
priority: critical
intent: "Project scaffolding, Supabase, base schema, RLS baseline, shared helpers"
scope: phase
depends_on: [CONSTRAINTS.constraints, SECURITY.security]

content:
  goal: "A running Next.js + Supabase project with typed DB, base migrations, RLS default-deny, and shared validation/permission helpers."
  milestones:
    - "M0.1 scaffold Next.js (App Router, TS strict) + Tailwind + shadcn/ui — task BE-P0-01"
    - "M0.2 Supabase project + env wiring + typed DB client (anon + server/service split) — task BE-P0-02"
    - "M0.3 base migration: enums, profiles, portals, portal_members + indexes — task BE-P0-03"
    - "M0.4 RLS baseline: enable RLS + default-deny on all tables, membership helper SQL fns — task BE-P0-04"
    - "M0.5 shared Zod schema package + reusable permission helpers (requireUser, requireRole) — task BE-P0-05"
    - "M0.6 storage buckets (public_assets, private_files) + storage policies — task BE-P0-06"
  exit_criteria:
    - "App boots locally; DB migrations apply cleanly."
    - "RLS on; no table is world-readable by default."
    - "Permission helpers unit-tested."
@end
```
