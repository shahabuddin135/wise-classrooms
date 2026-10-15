# Backend PLAN — Phase 19: Fees

> A tuition class runs on fees, and the families in this market already pay by
> Raast, bank transfer, Easypaisa or JazzCash and send the teacher a screenshot.
> This phase records that habit properly instead of replacing it: the student
> says "I've paid" with the screenshot, the teacher confirms in one tap, and a
> numbered receipt exists. Decision: MEMORY D47. Approved by the owner
> 2026-10-10.

```slc
@block PLAN phase_19
priority: high
intent: "Know who has paid, without a notebook and without chasing anyone awkwardly"
scope: global
depends_on: [plan/phase_18_open_doors.phase_18]

content:
  why:
    - "Fee leakage is the pain small academies name first; the money exists, the record of it does not"
    - "The weekly family note (P20) reports the fee, so the fee has to be a fact the classroom holds"

  delivers:
    - id: model
      what: "Migration 0031: fee_plans (one per classroom), fee_students (custom amount or waived), fee_dues (one per student per period), fee_payments (claimed or recorded, then confirmed or rejected)"
      how:
        - "Money is integer minor units (paisa, cents) plus an ISO currency code; PKR by default"
        - "A plan is monthly (amount, due day 1-28, first month) or once (amount, due date)"
        - "Dues are created when the teacher bills a period ('Bill October'), idempotently, so a student who joins later is billed by the same button and nobody is billed twice"
        - "A payment is recorded by a teacher (confirmed at once) or claimed by the student (pending until a teacher decides). Confirming issues the next receipt number for the classroom"
        - "A due is paid when its confirmed payments reach its amount; partly paid otherwise"
        - "Every write goes through SECURITY DEFINER functions; the tables have select policies only. A student sees their own dues and payments; classmates see nothing; the plan's amount and instructions are visible to members"
        - "Guests cannot set up or manage fees (SAVE_ACCOUNT); a guest student can still claim a payment"
    - id: proof
      what: "The screenshot of a payment, in private storage"
      how:
        - "Upload target minted by the server at {portal}/{student}/fees/{due}/{uuid}.{ext}; png, jpg, webp or pdf, 5 MB at most"
        - "The stored bytes are checked (real image or PDF, no scripts) before the claim is recorded, the same inspection submissions use"
        - "Teachers open it through a short-lived signed URL"
    - id: notify
      what: "In-app only: fee_due to the student when billed, fee_claimed to the teachers, fee_confirmed or fee_rejected back to the student"
    - id: reminders
      what: "A reminder the teacher sends from their own WhatsApp: a wa.me link with the message filled in and no number, so WhatsApp asks whom to send it to. No API, no keys, no phone numbers stored"

  deliberately_not:
    - "No payment gateway: a merchant account, keys and per-transaction fees are the owner's later decision; a gateway would be one more way a payment gets recorded"
    - "No late fines or automatic billing on a timer (no cron, by the owner's earlier decisions); the overview reminds the teacher to bill"
    - "No email for fees; the bell is enough until the owner asks"

  done_when: "0031 verified in PGlite (roles, guests, billing idempotency, claim/confirm/reject, receipt numbers, part payments); a teacher bills a month, a student claims with a screenshot, the teacher confirms and the receipt prints; tsc, lint and the suite green"
@end
```
