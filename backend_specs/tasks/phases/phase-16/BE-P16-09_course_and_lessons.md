```slc
@block TASK BE-P16-09
priority: medium
intent: "propose_course_module and propose_lesson"
scope: phase-16
depends_on: [BE-P16-03, contract/agent_tools_course.agent_tools_course]
estimate: 120

content:
  - "propose_course_module: create, update, delete, link_classes (added/removed on the card), set_intro"
  - "propose_lesson: update (long text summarised on the card, full text expandable), publish, unpublish, show_quiz, hide_quiz"

acceptance_criteria:
  unit:
    - "link_classes preview lists added and removed classes exactly"
    - "lesson update executes the proposed text byte for byte"
  live:
    - "create a module, link two classes, rename it, delete it; classes survive"
    - "edit a lesson summary; hide and show its quiz"
@end
```
