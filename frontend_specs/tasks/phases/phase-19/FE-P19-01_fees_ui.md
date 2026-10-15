```slc
@block TASK FE-P19-01
priority: critical
intent: "One screen for the teacher's month, one button for the student"
scope: phase-19
depends_on: [BE-P19-01]
estimate: 300

content:
  - "Teacher /p/{slug}/fees (Manage group, 'Fees'): totals for the month, 'Waiting for you' claims with the screenshot one tap away, the month's list with Mark paid, Record part, Waive and Remind on WhatsApp, and 'Bill October' when the month has no dues yet"
  - "Fee settings in a sheet: amount, currency, monthly or once, due day or due date, how to pay; a student's own amount or waiver from their row"
  - "Student /p/{slug}/fees: how to pay, their dues with a plain status, 'I've paid' (amount, method, reference, date, screenshot), and receipts"
  - "Receipt page /p/{slug}/fees/receipts/{paymentId}: printable, shareable as text on WhatsApp"
  - "Overview: the student's fee in the pick-up strip (urgent when overdue); the teacher's claims waiting and an unbilled month in the strip"
  - "Status is a word, an icon and a tone, never colour alone; amounts in the classroom's currency"

acceptance_criteria:
  - "fee-board.test.tsx: states render as words; Mark paid calls the action with the remaining amount; the WhatsApp link carries the message and no number"
  - "pay-dialog.test.tsx: amount prefilled with what is left; the screenshot is optional; a refusal is shown"
@end
```
