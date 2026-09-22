```slc
@block TASK FE-P16-02
priority: high
intent: "Close the approval card's gaps: the full proposed text one click away, a row per item after a bulk change, tests, and a look in a real browser"
scope: phase-16
depends_on: [FE-P16-01, BE-P16-11]
estimate: 90

content:
  - "'Read the full lesson text' (or description, introduction, practice task, Urdu recap): a native details element, one click, the exact text with its length, scrollable, dir=auto for Urdu"
  - "After a bulk change (due dates, classes, move to class): one row per item, a tick or a cross, and the reason for each one that didn't happen; kept when every item failed"
  - "The card wears the brand whatever it changes (it is a call to act); Approve is the ordinary primary button"
  - "proposal-card.test.tsx: waiting, one request however many clicks, done with links, bulk rows, all-failed rows, failure, cancel, used elsewhere, restored, expired, full text, offline"
  - "Browser: the card rendered from a restored chat on desktop and phone"

acceptance_criteria:
  - "11 component tests green; screenshots reviewed"
@end
```
