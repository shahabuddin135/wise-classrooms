# Backend CONTRACT — Agent tools: students (WARM)

> What a student needs from the agent to learn more independently. All read-only,
> all through the student's own RLS, all compact. Students never get a write tool.

```slc
@block CONTRACT agent_tools_student
priority: high
intent: "Student-facing reads that turn the agent into a study partner: lessons, own work, own feedback, own quiz review, class materials"
scope: phase-16
depends_on: [contract/agent_tools_api.agent_tools_api, arch/agent_context.agent_context_module]

content:
  needs_mapped:
    - need: "What should I study next?"
      tools: [STU-01 list_lessons]
    - need: "Explain today's lesson / explain it in Urdu / simpler"
      tools: [STU-02 get_lesson]
    - need: "What do I still have to hand in?"
      tools: [STU-03 list_assignments only_open]
    - need: "What did my teacher say about my work?"
      tools: [STU-04 get_my_feedback]
    - need: "Why did I get quiz questions wrong?"
      tools: [STU-05 review_my_quiz]
    - need: "Where is the recording / the slides / the link from class?"
      tools: [STU-06 list_materials]
    - need: "Make me a study plan / practice questions / explain this error"
      tools: "none: the model does it, grounded by STU-01..06; practice questions are never graded and never the real quiz"

  tools:
    - id: STU-01
      name: list_lessons
      input: "module?: number"
      returns: "{ id, module, title, minutes, quiz: passed | tried | not_tried | none }[] in course order; teachers also see drafts"

    - id: STU-02
      name: get_lesson
      input: "lesson_id"
      returns: "title, summary, body (clipped 6,000 chars), practice task, Urdu recap, quiz: { questions, pass_percent, xp } (never questions or answers)"
      counts_as: "a detail read (shares the budget of 3)"

    - id: STU-03
      name: "list_assignments (extended)"
      input: "only_open?: bool"
      change: "only_open keeps work that is not handed in, needs changes, or is still open; my_status for students; drafts and submission counts for teachers"

    - id: STU-04
      name: get_my_feedback
      input: "none"
      returns: "own submissions with a teacher decision or message, newest first, 10 max: { assignment, status, decision, message (clipped 800), when }"
      rls: "submissions and feedback the student can already read; nobody else's"

    - id: STU-05
      name: review_my_quiz
      input: "lesson_id"
      guard: "only for a quiz the student has attempted; otherwise refused with 'take it first, I can help you prepare'"
      returns: "latest attempt score + each missed question: prompt, what you picked, the right answer, the explanation"
      why_safe: "the same reveal the quiz page shows right after an attempt; the answer key is read server-side only for a quiz this student has already submitted"
      implementation: "attempt read with the student's client (RLS proves ownership); questions for that quiz read with the admin client; nothing else"

    - id: STU-06
      name: list_materials
      input: "class_id?, kind?: resource | media"
      returns: "published resources (title, type, url for http links) and media (title, kind, page link), newest first"

  prompt_rules:
    - "Never give quiz answers before an attempt; offer to explain the lesson or make practice questions instead"
    - "Never write work a student hands in; help them plan, check and fix their own"
    - "Point to the lesson, class or material by link when you use it"
@end
```
