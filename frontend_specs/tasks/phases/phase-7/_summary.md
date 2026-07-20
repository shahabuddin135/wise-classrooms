```slc
@block PHASE fe_phase_7_summary
priority: high
intent: "Polish — overview and task order (progress tracked in task_index)"
scope: phase-7
depends_on: none

content:
  name: "Polish"
  description: "Onboarding, accessibility, responsive/performance polish, tests"
  total_tasks: 4
  estimate: 255
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - FE-P7-01_onboarding
    - FE-P7-02_accessibility
    - FE-P7-03_responsive_perf
    - FE-P7-04_tests_e2e
@end
```
