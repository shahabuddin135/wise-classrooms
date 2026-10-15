# Backend CONTRACT — Fees API (HOT)

```slc
@block CONTRACT fees_api
priority: high
intent: "Who owes what, who has paid, and proof of both"
scope: file
depends_on: [plan/phase_19_fees.phase_19]

content:
  tables:
    fee_plans: "portal_id PK, currency (ISO 3), amount_minor, cycle (monthly|once), due_day 1-28, starts_on (first month, or the due date for once), instructions (how to pay), is_active, next_receipt"
    fee_students: "(portal_id, user_id) PK, amount_minor (null = plan amount), waived, note"
    fee_dues: "id, portal_id, user_id, period ('YYYY-MM' or 'once'), label, amount_minor, currency, due_on, status (open|paid|waived|cancelled); unique per classroom, student and period"
    fee_payments: "id, portal_id, due_id (composite FK to the due's classroom), user_id, amount_minor, method (cash|bank|easypaisa|jazzcash|raast|card|other), reference, paid_on, proof_path, status (pending|confirmed|rejected|void), source (student|teacher), receipt_no (per classroom, at confirmation), note, recorded_by, decided_by, decided_at"
  rls: "fee_plans: active members read. fee_students, fee_dues, fee_payments: the student's own rows, or any row of a classroom you teach. No write policies: every write goes through the functions below."

  operations:
    - id: FEE-01
      op: "Save the fee plan"
      fn: "fees_save_plan(p_portal, p_amount_minor, p_currency, p_cycle, p_due_day, p_starts_on, p_instructions, p_active) -> fee_plans"
      auth: "admin or owner; not a guest"
      errors: [UNAUTHENTICATED, FORBIDDEN, SAVE_ACCOUNT, INVALID_PLAN]
    - id: FEE-02
      op: "Set one student's fee"
      fn: "fees_set_student(p_portal, p_user, p_amount_minor, p_waived, p_note) -> fee_students"
      auth: "admin or owner; not a guest"
      rules: ["The student must be an active member", "null amount means the plan's amount"]
      errors: [FORBIDDEN, SAVE_ACCOUNT, NOT_MEMBER]
    - id: FEE-03
      op: "Bill a period"
      fn: "fees_bill(p_portal, p_period) -> integer (dues created)"
      auth: "admin or owner; not a guest"
      rules:
        - "monthly: p_period is 'YYYY-MM', not before the plan's first month and not more than one month ahead; once: p_period is 'once'"
        - "One due per active student per period; re-running only bills students who have none (late joiners)"
        - "A waived student gets a due marked waived, so the month's list is complete"
      errors: [FORBIDDEN, SAVE_ACCOUNT, NO_PLAN, PLAN_INACTIVE, BAD_PERIOD]
    - id: FEE-04
      op: "Teacher records a payment"
      fn: "fees_record_payment(p_due, p_amount_minor, p_method, p_reference, p_paid_on, p_note) -> fee_payments"
      auth: "admin or owner of the due's classroom; not a guest"
      rules: ["Confirmed at once with the next receipt number", "Refused on a due that is waived or cancelled (DUE_CLOSED) or already paid (ALREADY_PAID: void the wrong payment first)", "The due becomes paid when confirmed payments reach its amount"]
      errors: [FORBIDDEN, SAVE_ACCOUNT, NOT_FOUND, DUE_CLOSED, ALREADY_PAID, BAD_AMOUNT, BAD_DATE]
    - id: FEE-05
      op: "Student says they've paid"
      fn: "fees_claim_payment(p_due, p_amount_minor, p_method, p_reference, p_paid_on, p_proof_path) -> fee_payments"
      auth: "the student the due belongs to, while an active member (guests included)"
      rules:
        - "Pending until a teacher decides; at most 3 pending claims per due"
        - "proof_path, if given, must sit under {portal}/{student}/fees/{due}/ (the server minted it); the action has already checked the bytes"
        - "Refused on a due that is paid, waived or cancelled"
      errors: [FORBIDDEN, NOT_FOUND, DUE_CLOSED, TOO_MANY_CLAIMS, INVALID_PROOF, BAD_AMOUNT]
    - id: FEE-06
      op: "Teacher confirms or rejects a claim"
      fn: "fees_decide_payment(p_payment, p_confirm, p_reason) -> fee_payments"
      auth: "admin or owner; not a guest"
      rules: ["Only a pending claim", "Confirm issues the receipt number and updates the due", "Reject keeps the claim with the reason, and the due stays open"]
      errors: [FORBIDDEN, SAVE_ACCOUNT, NOT_FOUND, NOT_PENDING]
    - id: FEE-08
      op: "Void a payment recorded by mistake"
      fn: "fees_void_payment(p_payment, p_reason) -> fee_payments"
      auth: "admin or owner; not a guest"
      rules: ["Only a confirmed payment", "Keeps its receipt number, marked void, and stops counting", "The due reopens if it is no longer covered"]
      errors: [FORBIDDEN, SAVE_ACCOUNT, NOT_FOUND, NOT_CONFIRMED, REASON_REQUIRED]
    - id: FEE-07
      op: "Waive, cancel or reopen a due"
      fn: "fees_set_due(p_due, p_status, p_note) -> fee_dues"
      auth: "admin or owner; not a guest"
      rules: ["Cancel is refused when the due has confirmed payments (waive it instead)", "Reopen recomputes paid from confirmed payments"]
      errors: [FORBIDDEN, SAVE_ACCOUNT, NOT_FOUND, HAS_PAYMENTS]

  actions:
    - "saveFeePlanAction, setStudentFeeAction, billPeriodAction, recordPaymentAction, decidePaymentAction, setDueStatusAction, voidPaymentAction (teachers; audited; refuse guests with a sentence)"
    - "requestFeeProofUploadAction(portalId, dueId, {name, size}) -> {storage_path, token}; claimPaymentAction(portalId, {...}) verifies the stored proof bytes, then FEE-05"
    - "feeProofUrlAction(portalId, paymentId) -> short-lived signed URL, teachers and the paying student only"

  reads:
    - "getFeePlan(portalId): the plan or null; null as well while 0031 is unapplied"
    - "getFeeBoard(portalId, period): every active student with their due, confirmed total, pending claims and derived state (paid, part, due, overdue, waived, waiting, unbilled)"
    - "getMyFees(portalId): a student's dues, payments and receipts"
    - "getReceipt(portalId, paymentId): one confirmed payment with its classroom, student and teacher names"
@end
```
