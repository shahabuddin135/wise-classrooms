```slc
@block TASK BE-P19-01
priority: critical
intent: "Fees as facts the classroom holds, written only through rules"
scope: phase-19
depends_on: [contract/fees_api.fees_api]
estimate: 300

content:
  - "Migration 0031: four enums, four tables with select-only RLS, fees_refresh_due, FEE-01..07 functions, fee_* notification types"
  - "src/lib/fees/money.ts: minor units per currency, parse a typed amount, format for display"
  - "src/lib/fees/periods.ts: current period in the classroom's timezone, labels, due dates, the derived state of a due"
  - "src/lib/data/fees.ts: getFeePlan, getFeeBoard, getMyFees, getReceipt; empty or null while 0031 is unapplied"
  - "src/lib/actions/fees.ts: the actions in the contract, mapping each database refusal to a sentence; proofs verified with lib/files/inspect"
  - "Notifications: fee_due, fee_claimed, fee_confirmed, fee_rejected in the catalog and the bell, in-app only"

acceptance_criteria:
  - "0031 in PGlite: a student cannot read a classmate's dues; a guest teacher is refused; billing twice creates nothing new; a late joiner is billed on the second run; a claim by someone else is refused; confirm numbers receipts 1, 2, 3; two part payments make a due paid; reject leaves it open; cancel with payments refused"
  - "money.test.ts and periods.test.ts cover parsing, formatting and every derived state"
  - "fees.test.ts: guests refused with the save sentence; a proof outside the student's folder refused before the database is asked"
@end
```
