```slc
@block TASK BE-P0-02
priority: critical
intent: "Wire Supabase project, env, and typed DB clients with anon/server split"
scope: phase-0
estimate: 45
depends_on: [CONSTRAINTS.constraints, SECURITY.security]

content:
  steps:
    - "Create Supabase project; capture {SUPABASE_URL}, {SUPABASE_ANON_KEY}, {SUPABASE_SERVICE_ROLE_KEY} in .slc_secrets/.env.local."
    - "Add typed database types generation script."
    - "Create browser client (anon, RLS-bound) and server client (cookie session)."
    - "Create a server-only service-role client used strictly inside trusted server functions."
    - "Add .env.example documenting required vars with {PLACEHOLDER} tokens."
acceptance_criteria:
  - "Service-role key is never importable into client bundles (server-only guard)."
  - "Typed client compiles against generated DB types."
  - "A trivial authenticated query succeeds via the server client."
@end
```
