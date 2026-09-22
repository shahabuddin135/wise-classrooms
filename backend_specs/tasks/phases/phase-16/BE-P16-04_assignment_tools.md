```slc
@block TASK BE-P16-04
priority: high
intent: "The rest of propose_assignment, bulk due dates, link attachments, assignment stats"
scope: phase-16
depends_on: [BE-P16-02, contract/agent_tools_work.agent_tools_work]
estimate: 180

content:
  - "ops update, publish, unpublish, close, reopen, archive, delete (guarded), add_link, remove_attachment"
  - "propose_due_dates (ids or class; shift or set; max 20; per-item outcome)"
  - "get_assignment_stats (counts only)"

acceptance_criteria:
  unit:
    - "update diff lists only changed fields; no change refused"
    - "delete refused with a submission, allowed with none, re-checked at approve"
    - "shift keeps the wall-clock time across a DST change"
    - "21 selected refused; one failure reported beside the successes"
  live:
    - "update due -> row matches the preview; publish/archive statuses right"
    - "delete with a throwaway submission refused and row kept; without -> gone"
    - "shift three by one day -> each exactly one day later"
@end
```
