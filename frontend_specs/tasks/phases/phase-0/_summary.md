```slc
@block PHASE fe_phase_0_summary
priority: high
intent: "Foundations — overview and task order (progress tracked in task_index)"
scope: phase-0
depends_on: none

content:
  name: "Foundations"
  description: "Design system, shared UI + states, app shell/routing, API client + error mapping"
  total_tasks: 4
  estimate: 195
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - FE-P0-01_design_tokens
    - FE-P0-02_shared_components_states
    - FE-P0-03_app_shell
    - FE-P0-04_api_client
@end
```
