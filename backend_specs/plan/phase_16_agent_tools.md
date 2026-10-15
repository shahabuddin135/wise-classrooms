# Phase 16 — Agent classroom and study tools (WARM)

> The course agent can manage the classroom for a teacher: set and change work,
> schedule and move classes, run recurring series, post announcements and add
> links. It never writes on its own. Every change is a proposal the teacher
> approves on a card in the chat, and the approved change runs through the same
> server action the page's own buttons use. Students get study tools over their
> own lessons, work, feedback and quizzes. Scope unlock: MEMORY D37, extended by D38.

## Why this shape

A model with write access is a model that can be talked into writing. The
dangerous version of this feature lets the model call `deleteAssignmentAction`
directly, so a misread sentence, a hallucinated id, or a line of text planted in
an announcement becomes a real change in a real classroom. Here the model can
only *describe* a change. The server validates it, works out exactly what will
happen, signs it, and shows it to the teacher. Only the teacher's click runs it.

Routing every approved change through the existing actions means nothing new has
to be trusted: role checks, Zod schemas, RLS, "a move needs a reason", "a series
edit never deletes a class with work in it", audit rows, notifications and page
revalidation are all the ones the UI already relies on.

```slc
@block PLAN phase_16
priority: high
intent: "Teacher-approved classroom management through the course agent, built one tool group at a time, each tested before the next"
scope: phase-16
depends_on: [plan/release_2_roadmap.release_2_roadmap, arch/agent_actions.agent_actions_module, arch/agent_context.agent_context_module, contract/agent_tools_api.agent_tools_api]

content:
  goal: "A teacher can ask the agent to create, change, move, cancel or remove classroom things, see exactly what will happen, and approve it with one click. A student can use it as a study partner over their own course, work and results."

  order:
    - BE-P16-01: "Context and token budget: role prompts, server context block, compact results, repeat guard, history budget"
    - BE-P16-02: "Framework + propose_assignment op create, end to end, with the approval card and the live harness"
    - BE-P16-03: "Student study tools: lessons, open work, own feedback, own quiz review, materials"
    - BE-P16-04: "The rest of assignments: update, status, safe delete, bulk due dates, link attachments, stats"
    - BE-P16-05: "Classes: create, edit, move (reason), cancel/restore, delete, bulk cancel/shift"
    - BE-P16-06: "Recurring series: list, create, change, end (planner previews)"
    - BE-P16-07: "Organise + announcements"
    - BE-P16-08: "Resources (links) + media (videos, image links)"
    - BE-P16-09: "Course modules, lessons, quiz show/hide"
    - BE-P16-10: "Security and regression pass across every tool; README"
    - FE-P16-01: "Approval card and tool labels (built inside BE-P16-02, extended per task)"
  rule: "A task is done only when its unit tests pass AND its live check passes against a throwaway classroom. Then the next task starts."

  done_when:
    - "A teacher's request produces a card; Approve runs the change; the card shows the result with a link"
    - "A student's tool set contains no write tool at all (tested)"
    - "A forged, edited, replayed, expired or other-classroom proposal is refused (tested)"
    - "No real classroom, student or inbox is touched by any test"

  deferred:
    - "Undo of an approved change (the audit trail makes it possible later)"
    - "Creating lessons or quiz questions from chat (the curriculum import owns the answer key)"

  excluded:
    - "Reviewing, approving or rejecting submissions, feedback, XP and badges: CONTEXT non-goal 'AI grading'; XP is service-role only by design"
    - "Members, invitations, join codes and roles: identity and access, too wide a blast radius for a chat"
    - "Classroom settings, schedule settings (time zone re-timing), ownership transfer, deletion"
    - "File uploads: the agent cannot carry a file, so file resources, media files and file attachments stay in the UI"
    - "Messaging or poking students"

  open_decisions:
    - "Signing key: AGENT_ACTIONS_SECRET if set, otherwise derived from the Supabase secret key (HKDF). No new setup either way."
    - "Live tests call the configured model (currently Groq) a few dozen times per task, on the owner's key"
@end
```
