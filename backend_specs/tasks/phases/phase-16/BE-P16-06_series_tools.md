```slc
@block TASK BE-P16-06
priority: high
intent: "list_class_series and propose_series (create, update, end) with planner previews"
scope: phase-16
depends_on: [BE-P16-05, contract/agent_tools_schedule.agent_tools_schedule]
estimate: 150

content:
  - "list_class_series (read)"
  - "create: expandSeries preview; update: planSeriesUpdate preview; end: removed vs kept"

acceptance_criteria:
  unit:
    - "preview counts equal the action's reported counts for the same input"
    - "over 200 refused; weekly with no days refused"
    - "a class with work is kept, never removed"
  live:
    - "4-class weekly series -> 4 rows at the right instants"
    - "time change retimes future unmodified classes, leaves a hand-moved one"
    - "end with remove_future keeps the one with work"
@end
```
