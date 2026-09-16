```slc
@block PHASE be_phase_14_summary
priority: high
intent: "Course assistant — overview and task order (progress tracked in task_index)"
scope: phase-14
depends_on: plan/release_2_roadmap.release_2_roadmap

content:
  name: "Course assistant"
  description: "A classroom-scoped assistant on Claude via the Anthropic SDK, streamed into AI Elements, answering from live RLS-scoped course data"
  total_tasks: 1
  status_source: "../../task_index.task_index (single source of truth)"
  task_order:
    - BE-P14-01_course_assistant
@end
```
