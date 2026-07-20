```slc
@block PHASE be_phase_7_summary
priority: high
intent: "Hardening — overview and task order (progress tracked in task_index)"
scope: phase-7
depends_on: none

content:
  name: "Hardening"
  description: "Rate limiting, input hardening, security + gamification tests, seed, docs, E2E"
  total_tasks: 7
  estimate: 465
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P7-01_rate_limiting
    - BE-P7-02_input_hardening
    - BE-P7-03_rls_authz_tests
    - BE-P7-04_gamification_tests
    - BE-P7-05_seed_demo
    - BE-P7-06_docs_readme
    - BE-P7-07_e2e_backend
@end
```
