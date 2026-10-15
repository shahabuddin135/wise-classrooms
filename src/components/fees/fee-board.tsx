"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, Receipt, WhatsApp, XCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { toast } from "@/components/ui/toast";
import { ToneBadge } from "@/components/ui/tone";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { RowMenu } from "@/components/content/content-sheet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FeeStateBadge } from "./fee-state-badge";
import {
  billPeriodAction,
  decidePaymentAction,
  feeProofUrlAction,
  recordPaymentAction,
  setDueStatusAction,
  setStudentFeeAction,
} from "@/lib/actions/fees";
import { formatMoney, parseAmount, toInputString } from "@/lib/fees/money";
import { methodLabel, PAYMENT_METHODS, receiptLabel, daysUntil } from "@/lib/fees/periods";
import { feeReminderText, shortDate, whatsappLink } from "@/lib/fees/whatsapp";
import type { FeeBoardRow, PendingClaim } from "@/lib/data/fees";
import { cn } from "@/lib/utils";

type Ctx = {
  portalId: string;
  slug: string;
  classroom: string;
  teacherName: string | null;
  instructions: string | null;
  currency: string;
  /** "YYYY-MM-DD" in the classroom's timezone. */
  today: string;
};

// ---------------------------------------------------------------------------
// Bill the period
// ---------------------------------------------------------------------------

/** "Bill October": creates the month's fees; the same button later bills late joiners. */
export function BillButton({ portalId, period, label, count }: { portalId: string; period: string; label: string; count: number }) {
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await billPeriodAction(portalId, period);
          if (res.ok) toast(res.data.billed ? `Billed ${res.data.billed} student${res.data.billed === 1 ? "" : "s"} for ${label}` : "Everyone already has a fee for this month", "success");
          else toast(res.message, "error");
        })
      }
    >
      <Receipt aria-hidden /> {pending ? "Billing…" : `Bill ${label} (${count} student${count === 1 ? "" : "s"})`}
    </Button>
  );
}

// ---------------------------------------------------------------------------
// Claims waiting for the teacher
// ---------------------------------------------------------------------------

/** Open a signed link in a new tab. The tab opens on the click, so no popup blocker stops it. */
async function openProof(portalId: string, paymentId: string) {
  const tab = window.open("about:blank", "_blank");
  const res = await feeProofUrlAction(portalId, paymentId);
  if (!res.ok) {
    tab?.close();
    toast(res.message, "error");
    return;
  }
  if (tab) {
    tab.opener = null;
    tab.location.href = res.data.url;
  } else {
    window.location.href = res.data.url;
  }
}

export function PendingClaims({ portalId, claims }: { portalId: string; claims: PendingClaim[] }) {
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState<PendingClaim | null>(null);

  const confirm = (c: PendingClaim) =>
    start(async () => {
      const res = await decidePaymentAction(portalId, { payment_id: c.id, confirm: true });
      if (res.ok) toast(`Confirmed ${formatMoney(c.amountMinor, c.currency)} from ${c.name}`, "success");
      else toast(res.message, "error");
    });

  return (
    <>
      <ul className="divide-y">
        {claims.map((c) => (
          <li key={c.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {c.name} <span className="font-normal text-muted-foreground">says they paid</span>{" "}
                <span className="tabular font-semibold">{formatMoney(c.amountMinor, c.currency)}</span>
              </p>
              <p className="text-[12px] text-muted-foreground">
                {c.label}
                {c.amountMinor !== c.dueAmountMinor ? ` (fee is ${formatMoney(c.dueAmountMinor, c.currency)})` : ""} ·{" "}
                {methodLabel(c.method)}
                {c.reference ? ` · ref ${c.reference}` : ""} · paid {shortDate(c.paidOn)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {c.hasProof ? (
                <Button variant="outline" size="sm" onClick={() => void openProof(portalId, c.id)}>
                  <Eye aria-hidden /> Screenshot
                </Button>
              ) : (
                <span className="self-center text-[12px] text-muted-foreground">No screenshot</span>
              )}
              <Button variant="outline" size="sm" disabled={pending} onClick={() => setRejecting(c)}>
                <XCircle aria-hidden /> Not received
              </Button>
              <Button size="sm" disabled={pending} onClick={() => confirm(c)}>
                <CheckCircle2 aria-hidden /> Confirm
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <RejectDialog portalId={portalId} claim={rejecting} onClose={() => setRejecting(null)} />
    </>
  );
}

function RejectDialog({ portalId, claim, onClose }: { portalId: string; claim: PendingClaim | null; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={!!claim} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Payment not received?</DialogTitle>
          <DialogDescription>
            {claim ? `${claim.name} will see your reason, and their fee stays open.` : null}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!claim) return;
            const reason = String(new FormData(e.currentTarget).get("reason") ?? "").trim();
            setError(null);
            start(async () => {
              const res = await decidePaymentAction(portalId, { payment_id: claim.id, confirm: false, reason });
              if (res.ok) {
                toast("Sent back to the student", "success");
                onClose();
              } else setError(res.message);
            });
          }}
        >
          <FormError message={error} />
          <div>
            <Label htmlFor="reject-reason">Why</Label>
            <Textarea id="reject-reason" name="reason" rows={2} maxLength={300} placeholder="Nothing has arrived in my account yet. Please check the number." required />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Sending…" : "Send back"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// The month's list
// ---------------------------------------------------------------------------

export function FeeBoardList({ ctx, rows }: { ctx: Ctx; rows: FeeBoardRow[] }) {
  const [recording, setRecording] = useState<{ row: FeeBoardRow; full: boolean } | null>(null);
  const [editing, setEditing] = useState<FeeBoardRow | null>(null);
  const [pending, start] = useTransition();

  const setStatus = (row: FeeBoardRow, status: "open" | "waived" | "cancelled") =>
    start(async () => {
      if (!row.due) return;
      const res = await setDueStatusAction(ctx.portalId, { due_id: row.due.id, status });
      if (res.ok) toast(status === "open" ? "Reopened" : status === "waived" ? `Waived ${row.name}'s fee for ${row.due.label}` : "Cancelled", "success");
      else toast(res.message, "error");
    });

  return (
    <>
      <ul className="divide-y">
        {rows.map((row) => {
          const due = row.due;
          const open = row.state === "due" || row.state === "overdue" || row.state === "part" || row.state === "waiting";
          const left = due ? Math.max(0, due.amountMinor - row.confirmedMinor) : 0;
          const receipts = row.payments.filter((p) => p.status === "confirmed" && p.receiptNo);
          const days = due ? daysUntil(due.dueOn, ctx.today) : 0;
          const reminder =
            due && open
              ? whatsappLink(
                  feeReminderText({
                    studentName: row.name,
                    label: due.label,
                    amount: formatMoney(left || due.amountMinor, due.currency),
                    dueOn: due.dueOn,
                    overdue: row.state === "overdue",
                    classroom: ctx.classroom,
                    teacherName: ctx.teacherName,
                    instructions: ctx.instructions,
                  })
                )
              : null;

          return (
            <li key={row.userId} className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-medium">{row.name}</span>
                  <FeeStateBadge state={row.state} />
                  {row.isGuest ? (
                    <ToneBadge tone="tone-warning" title="Using a guest account. Their records stay with the class.">
                      Guest
                    </ToneBadge>
                  ) : null}
                </p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  {due ? (
                    <>
                      <span className="tabular">{formatMoney(due.amountMinor, due.currency)}</span>
                      {row.confirmedMinor > 0 && row.state !== "paid" ? (
                        <>
                          {" "}· paid <span className="tabular">{formatMoney(row.confirmedMinor, due.currency)}</span>, {formatMoney(left, due.currency)} left
                        </>
                      ) : null}
                      {open ? (
                        <> · {days < 0 ? `${-days} day${days === -1 ? "" : "s"} late` : days === 0 ? "due today" : `due ${shortDate(due.dueOn)}`}</>
                      ) : null}
                      {row.override?.note ? <> · {row.override.note}</> : null}
                    </>
                  ) : row.override?.waived ? (
                    "No fee for this student"
                  ) : (
                    "No fee for this month yet"
                  )}
                </p>
                {receipts.length ? (
                  <p className="mt-1 flex flex-wrap gap-x-3 text-[12px]">
                    {receipts.map((p) => (
                      <Link key={p.id} href={`/p/${ctx.slug}/fees/receipts/${p.id}`} className="font-medium text-primary hover:underline">
                        {receiptLabel(p.receiptNo)}
                      </Link>
                    ))}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {due && open ? (
                  <>
                    {reminder ? (
                      <Button asChild variant="outline" size="sm">
                        <a href={reminder} target="_blank" rel="noopener noreferrer" aria-label={`Remind about ${row.name}'s fee on WhatsApp`}>
                          <WhatsApp aria-hidden /> Remind
                        </a>
                      </Button>
                    ) : null}
                    <Button size="sm" disabled={pending} onClick={() => setRecording({ row, full: true })}>
                      <CheckCircle2 aria-hidden /> Mark paid
                    </Button>
                  </>
                ) : null}
                <RowMenu label={`More for ${row.name}`} disabled={pending}>
                  {due && open ? (
                    <DropdownMenuItem onSelect={() => setRecording({ row, full: false })}>Record a part payment</DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem onSelect={() => setEditing(row)}>Change {row.name.split(" ")[0]}&apos;s fee</DropdownMenuItem>
                  {due && open ? <DropdownMenuItem onSelect={() => setStatus(row, "waived")}>Waive {due.label}</DropdownMenuItem> : null}
                  {due && (row.state === "waived" || row.state === "cancelled") ? (
                    <DropdownMenuItem onSelect={() => setStatus(row, "open")}>Reopen {due.label}</DropdownMenuItem>
                  ) : null}
                  {due && open && row.confirmedMinor === 0 ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setStatus(row, "cancelled")}>
                        Cancel this fee
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </RowMenu>
              </div>
            </li>
          );
        })}
      </ul>

      <RecordPaymentDialog ctx={ctx} target={recording} onClose={() => setRecording(null)} />
      <StudentFeeDialog ctx={ctx} row={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function RecordPaymentDialog({
  ctx,
  target,
  onClose,
}: {
  ctx: Ctx;
  target: { row: FeeBoardRow; full: boolean } | null;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const due = target?.row.due ?? null;
  const left = due && target ? Math.max(0, due.amountMinor - target.row.confirmedMinor) : 0;

  return (
    <Dialog
      open={!!target}
      onOpenChange={(open) => {
        if (!open) {
          setError(null);
          setFieldErrors({});
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{target?.full ? "Mark as paid" : "Record a part payment"}</DialogTitle>
          <DialogDescription>
            {target && due ? `${target.row.name}, ${due.label}. A numbered receipt is made when you save.` : null}
          </DialogDescription>
        </DialogHeader>
        {due ? (
          <form
            noValidate
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const amount = parseAmount(String(fd.get("amount") ?? ""), due.currency);
              setError(null);
              setFieldErrors({});
              if (amount === null || amount < 1) {
                setFieldErrors({ amount_minor: ["Enter the amount received."] });
                return;
              }
              start(async () => {
                const res = await recordPaymentAction(ctx.portalId, {
                  due_id: due.id,
                  amount_minor: amount,
                  method: String(fd.get("method") ?? "cash"),
                  reference: String(fd.get("reference") ?? ""),
                  paid_on: String(fd.get("paid_on") ?? ctx.today),
                  note: String(fd.get("note") ?? ""),
                });
                if (res.ok) {
                  toast(`Recorded. Receipt ${res.data.receipt}`, "success");
                  onClose();
                } else {
                  if (res.fieldErrors) setFieldErrors(res.fieldErrors);
                  setError(res.message);
                }
              });
            }}
          >
            <FormError message={error} />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="pay-amount">Amount ({due.currency})</Label>
                <Input
                  id="pay-amount"
                  name="amount"
                  inputMode="decimal"
                  defaultValue={target?.full ? toInputString(left, due.currency) : ""}
                  aria-invalid={!!fieldErrors.amount_minor}
                  aria-describedby="pay-amount-error"
                />
              </div>
              <div>
                <Label htmlFor="pay-method">Paid by</Label>
                <Select id="pay-method" name="method" defaultValue="cash">
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <FieldError id="pay-amount-error" messages={fieldErrors.amount_minor} />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="pay-ref">Reference (optional)</Label>
                <Input id="pay-ref" name="reference" maxLength={120} placeholder="Transaction ID" />
              </div>
              <div>
                <Label htmlFor="pay-date">Paid on</Label>
                <Input id="pay-date" name="paid_on" type="date" defaultValue={ctx.today} max={ctx.today} />
              </div>
            </div>
            <div>
              <Label htmlFor="pay-note">Note (optional)</Label>
              <Input id="pay-note" name="note" maxLength={300} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Record payment"}
              </Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function StudentFeeDialog({ ctx, row, onClose }: { ctx: Ctx; row: FeeBoardRow | null; onClose: () => void }) {
  return (
    <Dialog open={!!row} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{row ? `${row.name}'s fee` : "Student's fee"}</DialogTitle>
          <DialogDescription>For a discount or a scholarship. It applies from the next month you bill.</DialogDescription>
        </DialogHeader>
        {/* Keyed by student, so the form starts from this student's own values. */}
        {row ? <StudentFeeForm key={row.userId} ctx={ctx} row={row} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function StudentFeeForm({ ctx, row, onClose }: { ctx: Ctx; row: FeeBoardRow; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const o = row.override;
  const [waived, setWaived] = useState(!!o?.waived);

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const raw = String(fd.get("amount") ?? "").trim();
        const amount = raw ? parseAmount(raw, ctx.currency) : null;
        if (raw && amount === null) {
          setError("Enter an amount, like 2500, or leave it empty for the classroom's fee.");
          return;
        }
        start(async () => {
          const res = await setStudentFeeAction(ctx.portalId, {
            user_id: row.userId,
            amount_minor: fd.get("waived") === "on" ? null : amount,
            waived: fd.get("waived") === "on",
            note: String(fd.get("note") ?? ""),
          });
          if (res.ok) {
            toast("Saved", "success");
            onClose();
          } else setError(res.message);
        });
      }}
    >
      <FormError message={error} />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="waived"
          checked={waived}
          onChange={(e) => setWaived(e.target.checked)}
          className="size-4 accent-primary"
        />
        No fee for this student
      </label>
      <div className={cn(waived && "opacity-50")}>
        <Label htmlFor="student-fee-amount">Their amount ({ctx.currency})</Label>
        <Input
          id="student-fee-amount"
          name="amount"
          inputMode="decimal"
          disabled={waived}
          placeholder="Leave empty for the classroom's fee"
          defaultValue={o?.amountMinor !== null && o?.amountMinor !== undefined ? toInputString(o.amountMinor, ctx.currency) : ""}
        />
      </div>
      <div>
        <Label htmlFor="student-fee-note">Note (optional)</Label>
        <Input id="student-fee-note" name="note" maxLength={300} placeholder="Sibling discount" defaultValue={o?.note ?? ""} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  );
}
