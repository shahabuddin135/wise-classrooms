```slc
@block PHASE be_phase_0_summary
priority: high
intent: "Foundations — overview and task order (progress tracked in task_index)"
scope: phase-0
depends_on: none

content:
  name: "Foundations"
  description: "Project scaffolding, Supabase, base schema, RLS baseline, shared helpers, storage buckets"
  total_tasks: 6
  estimate: 300
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P0-01_scaffold_nextjs
    - BE-P0-02_supabase_clients
    - BE-P0-03_base_migration
    - BE-P0-04_rls_baseline
    - BE-P0-05_shared_schemas_permissions
    - BE-P0-06_storage_buckets
@end
```
