```slc
@block TASK BE-P16-03
priority: high
intent: "Student study tools: lessons, open work, own feedback, own quiz review, class materials"
scope: phase-16
depends_on: [BE-P16-01, contract/agent_tools_student.agent_tools_student]
estimate: 180

content:
  - "STU-01 list_lessons with the student's quiz status"
  - "STU-02 get_lesson (detail read; quiz facts, never questions)"
  - "STU-03 list_assignments only_open + teacher ids/drafts/counts"
  - "STU-04 get_my_feedback"
  - "STU-05 review_my_quiz (attempted quizzes only; admin read scoped to that quiz)"
  - "STU-06 list_materials"
  - "student prompt part: quiz answers never before an attempt; practice questions are never graded"

acceptance_criteria:
  unit:
    - "review_my_quiz refuses with no attempt; with an attempt returns only missed questions"
    - "get_lesson output contains no quiz option text"
    - "only_open drops approved and closed work"
    - "budget test still green with the new tools"
  live:
    - "throwaway student: list_lessons and get_lesson answer through the route"
    - "a submitted quiz attempt -> review shows the missed question and its explanation"
@end
```
