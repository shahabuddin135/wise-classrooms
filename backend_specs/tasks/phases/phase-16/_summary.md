```slc
@block PHASE be_phase_16_summary
priority: high
intent: "Agent classroom and study tools: overview and task order (progress tracked in task_index)"
scope: phase-16
depends_on: plan/phase_16_agent_tools.phase_16

content:
  name: "Agent classroom and study tools"
  description: "Teachers: approved changes through the agent. Students: study tools over their own lessons, work, feedback and quizzes. One small cacheable prefix per role."
  total_tasks: 10
  estimate: 1620
  status_source: "../../task_index.task_index (single source of truth)"
  rule: "Each task ends with its unit tests and its live check green. Only then does the next start."
  task_order:
    - BE-P16-01_context_and_budget
    - BE-P16-02_framework_and_create_assignment
    - BE-P16-03_student_tools
    - BE-P16-04_assignment_tools
    - BE-P16-05_class_tools
    - BE-P16-06_series_tools
    - BE-P16-07_organise_and_announcements
    - BE-P16-08_resources_and_media
    - BE-P16-09_course_and_lessons
    - BE-P16-10_security_pass_and_docs
@end
```
