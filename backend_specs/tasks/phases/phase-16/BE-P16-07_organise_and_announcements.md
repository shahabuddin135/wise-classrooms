```slc
@block TASK BE-P16-07
priority: medium
intent: "propose_move_to_class and propose_announcement (all ops)"
scope: phase-16
depends_on: [BE-P16-02, contract/agent_tools_work.agent_tools_work, contract/agent_tools_content.agent_tools_content]
estimate: 150

content:
  - "propose_move_to_class: up to 20 items to a class or the whole classroom"
  - "propose_announcement: create (draft default), update, publish, unpublish, pin, unpin, archive, delete"
  - "list_announcements: ids and drafts for teachers"

acceptance_criteria:
  unit:
    - "a class id from another classroom is refused (not found through RLS)"
    - "publish warns that everyone is emailed"
  live:
    - "move two items in and back out"
    - "create draft -> publish -> pin -> delete, each row state checked"
@end
```
