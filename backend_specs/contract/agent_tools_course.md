# Backend CONTRACT — Agent tools: course, lessons, quizzes (WARM)

```slc
@block CONTRACT agent_tools_course
priority: medium
intent: "propose_course_module and propose_lesson (ops): the course outline and lesson content"
scope: phase-16
depends_on: [contract/agent_tools_api.agent_tools_api, contract/agent_tools_student.agent_tools_student]

content:
  tools:
    - name: propose_course_module    # AGT-25
      fields: "op: create | update | delete | link_classes | set_intro, module_id?, title?, summary?, body? (Markdown), outcomes?: string[], class_ids?: uuid[], intro?, publish?"
      link_classes: "replaces the module's class list; the card shows added and removed classes"
      delete: "classes keep existing; only the module and its links go"
      executes: "createModuleAction | updateModuleAction | deleteModuleAction | setModuleClassesAction | updateCourseIntroAction"

    - name: propose_lesson           # AGT-26
      fields: "op: update | publish | unpublish | show_quiz | hide_quiz, lesson_id, title?, summary?, body?, practice?, urdu?, minutes?"
      update: "a long body is shown on the card as a word count and the first lines, with the full text one click away; the executed text is exactly the proposed text"
      style: "course writing style applies: plain English, short sentences, no em dashes, Urdu recap in Urdu script"
      executes: "updateLessonAction | setQuizPublishedAction"
      not_here: "creating lessons or writing quiz questions: the curriculum import owns both, so the answer key never comes from a chat"
@end
```
