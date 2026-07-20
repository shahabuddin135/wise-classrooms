# Wise Portals — SPEC (Global Router)

> Entry point for the Wise Portals project. Every session MUST start here.
> Follow `read_order` exactly. Load all HOT tier index files once. Resolve
> `depends_on` per task to load only WARM sections. Do not skip files.
>
> Governed by `slc_universal_structure.md` (behavioral contract / "the law")
> and `SLC.md` (syntax). Spec files live at the project root (see MEMORY D18).

## READ ORDER (MANDATORY)

1. CONTEXT.md
2. CONSTRAINTS.md
3. SECURITY.md
4. MEMORY.md
5. backend_specs/arch/arch_index.md
6. backend_specs/contract/contract_index.md
7. backend_specs/plan/plan_index.md
8. backend_specs/tasks/task_index.md
9. frontend_specs/arch/arch_index.md
10. frontend_specs/contract/contract_index.md
11. frontend_specs/plan/plan_index.md
12. frontend_specs/tasks/task_index.md

Do not skip or reorder these steps. The machine-readable form is the `INDEX root`
block below; this list and that block must stay in sync.

## EXECUTION RULES

- No code generation before ARCH files are finalized.
- `task_index.md` is the single source of truth for task status; individual task
  files carry no status and are loaded on-demand via `depends_on`.
- Backend precedes frontend. `CONTRACT` is authoritative; frontend mirrors it and
  may not invent endpoints (mismatch → `CONTRACT_MISMATCH`).
- Every mutation re-verifies auth + authorization on the server (see SECURITY).
- Before implementing any service/library, fetch current docs via Context7
  (see `META must_read_latest`).
- On any rule violation: stop, report the violated file + rule, ask for
  correction. Silent correction is forbidden.

## APPROVAL & IMMUTABILITY

- `task_index.md` is approved before execution; changing scope after approval
  requires an explicit unlock recorded in MEMORY.md.
- Authority order on conflict: SPEC → MEMORY → SECURITY → CONSTRAINTS → ARCH →
  PLAN → TASKS. Higher authority always wins.

```slc
@block INDEX root
priority: critical
intent: "Global router — read order + latest-docs routing for Wise Portals"
scope: global
depends_on: none

read_order:
  - CONTEXT.context
  - CONSTRAINTS.constraints
  - SECURITY.security
  - MEMORY.memory
  - backend_specs/arch/arch_index.arch_index
  - backend_specs/contract/contract_index.contract_index
  - backend_specs/plan/plan_index.plan_index
  - backend_specs/tasks/task_index.task_index
  - frontend_specs/arch/arch_index.arch_index
  - frontend_specs/contract/contract_index.contract_index
  - frontend_specs/plan/plan_index.plan_index
  - frontend_specs/tasks/task_index.task_index
failure_if_skipped: true

content:
  short: "Start here. Read CONTEXT→CONSTRAINTS→SECURITY→MEMORY, then load the four HOT indexes per stack (backend first, frontend second)."
  build_order: "Backend precedes frontend. Frontend CONTRACT mirrors backend CONTRACT and may not invent endpoints."
  tiers:
    HOT: "SPEC.md + every *_index.md — load once per session"
    WARM: "individual task files, arch/ sections, contract/ sections — load on-demand via depends_on"
    COLD: "CONTEXT.md, CONSTRAINTS.md — reload only when specs change"
@end
```

```slc
@block META must_read_latest
priority: critical
intent: "Fetch current docs via Context7 before implementing any integration"
scope: global
depends_on: none

must_read_latest:
  - service: "Next.js (App Router)"
    url_hint: "context7://nextjs"
  - service: "React (Server Components)"
    url_hint: "context7://react"
  - service: "TypeScript"
    url_hint: "context7://typescript"
  - service: "Supabase JS Client"
    url_hint: "context7://supabase"
  - service: "Supabase Auth"
    url_hint: "context7://supabase-auth"
  - service: "Supabase Storage"
    url_hint: "context7://supabase-storage"
  - service: "Postgres Row Level Security"
    url_hint: "context7://postgres"
  - service: "Tailwind CSS"
    url_hint: "context7://tailwindcss"
  - service: "shadcn/ui"
    url_hint: "context7://shadcn-ui"
  - service: "Zod"
    url_hint: "context7://zod"
  - service: "React Hook Form"
    url_hint: "context7://react-hook-form"
  - service: "Vercel Deploy"
    url_hint: "context7://vercel"

content:
  rule: "Before implementing any service/framework/library integration, call mcp_context7_resolve-library-id then mcp_context7_get-library-docs. If Context7 is unavailable, use the IDE web-search tool. Never rely on training data alone for API surface."
@end
```

```slc
@block CONTRACT project_identity
priority: high
intent: "Fixed project facts used across all specs"
scope: global
depends_on: none

content:
  product_name: "Wise Portals"
  brand_rule: "Global brand stays small/quiet. The individual portal name is the most prominent title on every page."
  primary_experience: "A single responsive dashboard at /p/[portalSlug]."
  slug_owner_route: "Auth, portal creation, settings, and owner-only admin may use separate protected routes/dialogs."
@end
```
