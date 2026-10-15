```slc
@block PHASE be_phase_12_summary
priority: high
intent: "Search — overview and task order (progress tracked in task_index)"
scope: phase-12
depends_on: plan/release_2_roadmap.release_2_roadmap

content:
  name: "Search"
  description: "An RLS-safe, trigger-maintained search index and a fast command palette with previews, caching and history"
  total_tasks: 1
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P12-01_search
@end
```
