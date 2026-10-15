# Backend CONTRACT — Agent tools: classes and series (WARM)

```slc
@block CONTRACT agent_tools_schedule
priority: critical
intent: "propose_class (ops), propose_classes_bulk, list_class_series, propose_series (ops)"
scope: phase-16
depends_on: [contract/agent_tools_api.agent_tools_api, MEMORY.memory]

content:
  tools:
    - name: propose_class
      fields: "op, class_id?, title?, topic?, date?, time?, shift_days?, shift_hours?, duration_minutes?, meet_url?, publish?, reason?"
      ops:
        - op: create     # AGT-06
          needs: "title, date, time, duration_minutes, publish"
          preview: "day and time in zone, length, link (defaults to the classroom's default link)"
          warns: "in the past; overlaps a named class; publish + future -> notification and email"
          executes: createClassAction
        - op: update     # AGT-07
          needs: "class_id + title/topic/duration/meet_url/publish"
          refuses: "date or time given (that is op move, which needs a reason)"
          warns: "duration change on a series class -> leaves its series"
          executes: updateClassAction
        - op: move       # AGT-08
          needs: "class_id, (date + time) or a shift, reason"
          preview: "old -> new in zone, the reason students will read; back to the original slot clears the move"
          warns: "class-moved email; leaves its series; overlaps"
          executes: "updateClassAction { starts_at, reason }"
        - op: "cancel | restore"   # AGT-09
          needs: "class_id; reason for cancel"
          executes: "cancelClassAction | restoreClassAction"
        - op: delete     # AGT-10
          preview: "attached assignments, resources and recordings that go back to the whole classroom (none deleted)"
          warns: "in the past (its record goes); for a future class suggest cancel"
          executes: deleteClassAction

    - name: propose_classes_bulk   # AGT-28
      fields: "op: cancel | restore | shift, class_ids (1..20), reason, shift_days?, shift_hours?"
      use: "'no classes next week, it's Eid' -> one card, one reason"
      preview: "one row per class"
      executes: "cancelClassAction | restoreClassAction | updateClassAction per class; per-item outcome"

    - name: list_class_series      # AGT-11, read
      returns: "{ id, name, rule in words, time + zone, next class, classes left }[]"

    - name: propose_series
      fields: "op, series_id?, name?, days?: (MO..SU)[], every_weeks?, start_date?, time?, duration_minutes?, until_date?, count?, meet_url?, publish?, remove_future?"
      ops:
        - op: create     # AGT-12
          preview: "rule in words, number of classes, first and last date (expandSeries, nothing written)"
          refuses: "over 200 classes; weekly with no days; both until_date and count, or neither"
          executes: createSeriesAction
        - op: update     # AGT-13
          preview: "planSeriesUpdate: retimed, added, removed, kept because work is attached"
          executes: updateSeriesAction
        - op: end        # AGT-14
          preview: "future classes removed vs kept"
          executes: "deleteSeriesAction { removeFuture }"

  reads_changed:
    list_classes: "teachers get id, unpublished classes, series_id and attached-work counts"

  known_issue:
    found: "2026-09-21, while testing AGT-13"
    what: "planSeriesUpdate (P11) pairs the editable future classes with the new rule's future times in date order and does not reserve the slot of a moved, cancelled or hand-edited class. With one of those ahead, a series edit moves every later class a week earlier and adds a new class in the freed slot. The Classes page edits series through the same action, so it is affected today."
    example: "Saturdays 26 Sep to 17 Oct, 3 Oct cancelled, time 20:00 -> 19:00: 10 Oct moves to 3 Oct, 17 Oct to 10 Oct, and a new class appears on 17 Oct"
    agent_guard: "propose_series update refuses while any upcoming class in the series is moved, cancelled or detached, and suggests per-class changes or ending and recreating the series"
    fix: "pair by series_slot (each class's original occurrence) against the old rule's occurrences, reserving slots held by non-editable classes; owner to decide, since it changes P11 behaviour"
@end
```
