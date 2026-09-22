```slc
@block TASK BE-P16-05
priority: high
intent: "propose_class (create, update, move, cancel, restore, delete) and propose_classes_bulk"
scope: phase-16
depends_on: [BE-P16-02, contract/agent_tools_schedule.agent_tools_schedule]
estimate: 180

content:
  - "propose_class ops; default meet link; overlap warning; publish required on create"
  - "propose_classes_bulk: cancel / restore / shift up to 20 with one reason"
  - "list_classes for teachers: id, unpublished, series_id, attached-work count"

acceptance_criteria:
  unit:
    - "move without a reason refused before a card; update with a time refused"
    - "overlap found; touching edges are not overlaps"
    - "back to moved_from previews 'clears the move'"
  live:
    - "create -> exact instant; move -> moved_from + reason + rescheduled"
    - "cancel then restore; bulk cancel two with one reason"
    - "delete a class with work -> class gone, work kept with no class"
@end
```
