import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { currentPeriod, dueState, periodLabel, todayIn, type DueState } from "@/lib/fees/periods";
import type { FeeCycle, FeeDueStatus, FeePaymentMethod, FeePaymentStatus } from "@/lib/supabase/database.types";

/**
 * Fees (migration 0031), read through the caller's own session.
 *
 * RLS does the deciding: a student's reads return their own rows, a teacher's
 * return the classroom's. Every read answers empty (or null) while 0031 is
 * unapplied, so the app runs unchanged until the owner applies it.
 */

const missingTable = (e: { code?: string } | null | undefined) =>
  e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST202" || e?.code === "42703";

export type FeePlan = {
  portalId: string;
  currency: string;
  amountMinor: number;
  cycle: FeeCycle;
  dueDay: number;
  startsOn: string;
  instructions: string | null;
  isActive: boolean;
};

export type FeeDue = {
  id: string;
  userId: string;
  period: string;
  label: string;
  amountMinor: number;
  currency: string;
  dueOn: string;
  status: FeeDueStatus;
  note: string | null;
};

export type FeePayment = {
  id: string;
  dueId: string;
  userId: string;
  amountMinor: number;
  method: FeePaymentMethod;
  reference: string | null;
  paidOn: string;
  hasProof: boolean;
  status: FeePaymentStatus;
  source: "student" | "teacher";
  receiptNo: number | null;
  note: string | null;
  createdAt: string;
};

type PlanRow = {
  portal_id: string;
  currency: string;
  amount_minor: number;
  cycle: FeeCycle;
  due_day: number;
  starts_on: string;
  instructions: string | null;
  is_active: boolean;
};
type DueRow = {
  id: string;
  user_id: string;
  period: string;
  label: string;
  amount_minor: number;
  currency: string;
  due_on: string;
  status: FeeDueStatus;
  note: string | null;
};
type PaymentRow = {
  id: string;
  due_id: string;
  user_id: string;
  amount_minor: number;
  method: FeePaymentMethod;
  reference: string | null;
  paid_on: string;
  proof_path: string | null;
  status: FeePaymentStatus;
  source: "student" | "teacher";
  receipt_no: number | null;
  note: string | null;
  created_at: string;
};

const DUE_COLUMNS = "id, user_id, period, label, amount_minor, currency, due_on, status, note";
const PAYMENT_COLUMNS = "id, due_id, user_id, amount_minor, method, reference, paid_on, proof_path, status, source, receipt_no, note, created_at";

const toPlan = (r: PlanRow): FeePlan => ({
  portalId: r.portal_id,
  currency: r.currency,
  amountMinor: Number(r.amount_minor),
  cycle: r.cycle,
  dueDay: r.due_day,
  startsOn: r.starts_on,
  instructions: r.instructions,
  isActive: r.is_active,
});
const toDue = (r: DueRow): FeeDue => ({
  id: r.id,
  userId: r.user_id,
  period: r.period,
  label: r.label,
  amountMinor: Number(r.amount_minor),
  currency: r.currency,
  dueOn: r.due_on,
  status: r.status,
  note: r.note,
});
const toPayment = (r: PaymentRow): FeePayment => ({
  id: r.id,
  dueId: r.due_id,
  userId: r.user_id,
  amountMinor: Number(r.amount_minor),
  method: r.method,
  reference: r.reference,
  paidOn: r.paid_on,
  // The key itself never leaves the server; a link is signed on request.
  hasProof: !!r.proof_path,
  status: r.status,
  source: r.source,
  receiptNo: r.receipt_no,
  note: r.note,
  createdAt: r.created_at,
});

/** The classroom's fee plan, or null (none set, or 0031 not applied). Once per request. */
export const getFeePlan = cache(async (portalId: string): Promise<FeePlan | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("fee_plans")
    .select("portal_id, currency, amount_minor, cycle, due_day, starts_on, instructions, is_active")
    .eq("portal_id", portalId)
    .maybeSingle<PlanRow>();
  if (error || !data) return null;
  return toPlan(data);
});

/** Whether fees can be used at all here (migration 0031 applied). */
export const feesAvailable = cache(async (portalId: string): Promise<boolean> => {
  const supabase = await createClient();
  const { error } = await supabase.from("fee_plans").select("portal_id", { head: true, count: "exact" }).eq("portal_id", portalId);
  return !missingTable(error);
});

function summarise(due: FeeDue, payments: FeePayment[], today: string) {
  const mine = payments.filter((p) => p.dueId === due.id);
  const confirmedMinor = mine.filter((p) => p.status === "confirmed").reduce((sum, p) => sum + p.amountMinor, 0);
  const pendingClaims = mine.filter((p) => p.status === "pending").length;
  const state = dueState({ status: due.status, amountMinor: due.amountMinor, confirmedMinor, pendingClaims, dueOn: due.dueOn, today });
  return { confirmedMinor, pendingClaims, state, payments: mine };
}

export type FeeBoardRow = {
  userId: string;
  name: string;
  isGuest: boolean;
  due: FeeDue | null;
  confirmedMinor: number;
  pendingClaims: number;
  /** "unbilled" when this period has no due for them yet. */
  state: DueState | "unbilled";
  override: { amountMinor: number | null; waived: boolean; note: string | null } | null;
  payments: FeePayment[];
};

export type PendingClaim = FeePayment & { name: string; label: string; currency: string; dueAmountMinor: number };

export type FeeBoard = {
  /** False while migration 0031 is unapplied: the page says so. */
  available: boolean;
  plan: FeePlan | null;
  period: string;
  rows: FeeBoardRow[];
  /** Every claim waiting for a teacher, whatever the period. */
  pending: PendingClaim[];
  totals: {
    billedMinor: number;
    collectedMinor: number;
    outstandingMinor: number;
    overdue: number;
    unbilled: number;
  };
};

/**
 * The teacher's month: every active student, their due for `period`, what has
 * been confirmed, and every claim still waiting (from any period). Names in
 * full, because this is the teacher's own record.
 */
export async function getFeeBoard(portalId: string, period: string, timeZone: string | null): Promise<FeeBoard> {
  const supabase = await createClient();
  const today = todayIn(timeZone);
  const empty: FeeBoard = {
    available: true,
    plan: null,
    period,
    rows: [],
    pending: [],
    totals: { billedMinor: 0, collectedMinor: 0, outstandingMinor: 0, overdue: 0, unbilled: 0 },
  };

  const [planRes, members, duesRes, pendingRes, overridesRes] = await Promise.all([
    supabase
      .from("fee_plans")
      .select("portal_id, currency, amount_minor, cycle, due_day, starts_on, instructions, is_active")
      .eq("portal_id", portalId)
      .maybeSingle<PlanRow>(),
    supabase
      .from("portal_members")
      .select("user_id")
      .eq("portal_id", portalId)
      .eq("status", "active")
      .eq("role", "student")
      .returns<{ user_id: string }[]>(),
    supabase.from("fee_dues").select(DUE_COLUMNS).eq("portal_id", portalId).eq("period", period).returns<DueRow[]>(),
    supabase.from("fee_payments").select(PAYMENT_COLUMNS).eq("portal_id", portalId).eq("status", "pending").order("created_at").returns<PaymentRow[]>(),
    supabase
      .from("fee_students")
      .select("user_id, amount_minor, waived, note")
      .eq("portal_id", portalId)
      .returns<{ user_id: string; amount_minor: number | null; waived: boolean; note: string | null }[]>(),
  ]);
  if (missingTable(planRes.error) || missingTable(duesRes.error)) return { ...empty, available: false };

  const plan = planRes.data ? toPlan(planRes.data) : null;
  const dues = (duesRes.data ?? []).map(toDue);
  const dueIds = dues.map((d) => d.id);
  const { data: paymentRows } = dueIds.length
    ? await supabase.from("fee_payments").select(PAYMENT_COLUMNS).in("due_id", dueIds).returns<PaymentRow[]>()
    : { data: [] as PaymentRow[] };
  const payments = (paymentRows ?? []).map(toPayment);

  // Pending claims may belong to other periods; fetch the dues they point at.
  const pendingPayments = (pendingRes.data ?? []).map(toPayment);
  const otherDueIds = [...new Set(pendingPayments.map((p) => p.dueId))].filter((id) => !dueIds.includes(id));
  const { data: otherDues } = otherDueIds.length
    ? await supabase.from("fee_dues").select(DUE_COLUMNS).in("id", otherDueIds).returns<DueRow[]>()
    : { data: [] as DueRow[] };
  const dueById = new Map([...dues, ...(otherDues ?? []).map(toDue)].map((d) => [d.id, d]));

  // Names: students in the board, plus anyone with a claim (they may have left).
  const ids = [...new Set([...(members.data ?? []).map((m) => m.user_id), ...pendingPayments.map((p) => p.userId)])];
  const names = await namesFor(supabase, ids);
  const overrides = new Map((overridesRes.data ?? []).map((o) => [o.user_id, o]));

  const totals = { billedMinor: 0, collectedMinor: 0, outstandingMinor: 0, overdue: 0, unbilled: 0 };
  const rows: FeeBoardRow[] = (members.data ?? []).map(({ user_id }) => {
    const due = dues.find((d) => d.userId === user_id) ?? null;
    const o = overrides.get(user_id);
    const override = o ? { amountMinor: o.amount_minor === null ? null : Number(o.amount_minor), waived: o.waived, note: o.note } : null;
    const person = names.get(user_id) ?? { name: "Student", isGuest: false };
    if (!due) {
      totals.unbilled += 1;
      return { userId: user_id, ...person, due: null, confirmedMinor: 0, pendingClaims: 0, state: "unbilled", override, payments: [] };
    }
    const s = summarise(due, payments, today);
    if (due.status !== "waived" && due.status !== "cancelled") {
      totals.billedMinor += due.amountMinor;
      totals.collectedMinor += s.confirmedMinor;
      totals.outstandingMinor += Math.max(0, due.amountMinor - s.confirmedMinor);
    }
    if (s.state === "overdue") totals.overdue += 1;
    return { userId: user_id, ...person, due, confirmedMinor: s.confirmedMinor, pendingClaims: s.pendingClaims, state: s.state, override, payments: s.payments };
  });

  const order: Record<FeeBoardRow["state"], number> = { overdue: 0, waiting: 1, part: 2, due: 3, unbilled: 4, paid: 5, waived: 6, cancelled: 7 };
  rows.sort((a, b) => order[a.state] - order[b.state] || a.name.localeCompare(b.name));

  const pending: PendingClaim[] = pendingPayments
    .filter((p) => dueById.has(p.dueId))
    .map((p) => {
      const due = dueById.get(p.dueId)!;
      return { ...p, name: names.get(p.userId)?.name ?? "Student", label: due.label, currency: due.currency, dueAmountMinor: due.amountMinor };
    });

  return { available: true, plan, period, rows, pending, totals };
}

async function namesFor(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[]
): Promise<Map<string, { name: string; isGuest: boolean }>> {
  if (!ids.length) return new Map();
  type Row = { id: string; display_name: string; is_guest?: boolean };
  let { data, error } = await supabase.from("profiles").select("id, display_name, is_guest").in("id", ids).returns<Row[]>();
  if (error?.code === "42703") {
    ({ data } = await supabase.from("profiles").select("id, display_name").in("id", ids).returns<Row[]>());
  }
  return new Map((data ?? []).map((p) => [p.id, { name: p.display_name, isGuest: p.is_guest === true }]));
}

export type MyFeeDue = FeeDue & { confirmedMinor: number; pendingClaims: number; state: DueState; payments: FeePayment[] };

/** A student's own fees in one classroom: newest first, with what they've paid. */
export async function getMyFees(
  portalId: string,
  userId: string,
  timeZone: string | null
): Promise<{ available: boolean; plan: FeePlan | null; dues: MyFeeDue[] }> {
  const supabase = await createClient();
  const today = todayIn(timeZone);
  const [plan, duesRes, paymentsRes] = await Promise.all([
    getFeePlan(portalId),
    supabase.from("fee_dues").select(DUE_COLUMNS).eq("portal_id", portalId).eq("user_id", userId).order("due_on", { ascending: false }).returns<DueRow[]>(),
    supabase.from("fee_payments").select(PAYMENT_COLUMNS).eq("portal_id", portalId).eq("user_id", userId).order("created_at", { ascending: false }).returns<PaymentRow[]>(),
  ]);
  if (missingTable(duesRes.error)) return { available: false, plan: null, dues: [] };
  const payments = (paymentsRes.data ?? []).map(toPayment);
  const dues = (duesRes.data ?? []).map(toDue).map((d) => ({ ...d, ...summarise(d, payments, today) }));
  return { available: true, plan, dues };
}

/** The student's most pressing open due, for the overview and the pick-up strip. */
export async function getMyNextDue(portalId: string, userId: string, timeZone: string | null): Promise<MyFeeDue | null> {
  const { dues } = await getMyFees(portalId, userId, timeZone);
  const open = dues.filter((d) => d.state === "overdue" || d.state === "due" || d.state === "part" || d.state === "waiting");
  // Overdue first, then the soonest due date.
  open.sort((a, b) => Number(b.state === "overdue") - Number(a.state === "overdue") || a.dueOn.localeCompare(b.dueOn));
  return open[0] ?? null;
}

export type Receipt = {
  payment: FeePayment;
  due: FeeDue;
  studentName: string;
  receivedBy: string | null;
};

/** One numbered payment. RLS lets the student and the classroom's teachers read it. */
export async function getReceipt(portalId: string, paymentId: string): Promise<Receipt | null> {
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("fee_payments")
    .select(`${PAYMENT_COLUMNS}, decided_by`)
    .eq("portal_id", portalId)
    .eq("id", paymentId)
    .in("status", ["confirmed", "void"])
    .maybeSingle<PaymentRow & { decided_by: string | null }>();
  if (error || !row) return null;
  const { data: dueRow } = await supabase.from("fee_dues").select(DUE_COLUMNS).eq("id", row.due_id).maybeSingle<DueRow>();
  if (!dueRow) return null;
  const names = await namesFor(supabase, [row.user_id, ...(row.decided_by ? [row.decided_by] : [])]);
  return {
    payment: toPayment(row),
    due: toDue(dueRow),
    studentName: names.get(row.user_id)?.name ?? "Student",
    receivedBy: row.decided_by ? (names.get(row.decided_by)?.name ?? null) : null,
  };
}

/** Claims waiting for a teacher, for the overview's strip. Zero when there is no fees table. */
export async function pendingFeeClaims(portalId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("fee_payments")
    .select("id", { count: "exact", head: true })
    .eq("portal_id", portalId)
    .eq("status", "pending");
  return error ? 0 : (count ?? 0);
}

/** How many dues a period has (0 = not billed yet), for the teacher's "Bill October" nudge. */
export async function dueCountForPeriod(portalId: string, period: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("fee_dues")
    .select("id", { count: "exact", head: true })
    .eq("portal_id", portalId)
    .eq("period", period);
  return error ? 0 : (count ?? 0);
}

/**
 * What the overview's pick-up strip needs about fees, in one call: the
 * student's most pressing due, or the teacher's waiting claims and an unbilled
 * current period. Undefined when the classroom has no fee plan.
 */
export async function overviewFees(opts: {
  portalId: string;
  userId: string | null;
  isStudent: boolean;
  isAdmin: boolean;
  timeZone: string | null;
}): Promise<
  | {
      nextDue?: { label: string; leftMinor: number; currency: string; dueOn: string; state: "due" | "overdue" | "part" | "waiting" } | null;
      pendingClaims?: number;
      unbilled?: { label: string } | null;
    }
  | undefined
> {
  const plan = await getFeePlan(opts.portalId);
  if (!plan) return undefined;
  if (opts.isStudent && opts.userId) {
    const due = await getMyNextDue(opts.portalId, opts.userId, opts.timeZone);
    if (!due || due.state === "paid" || due.state === "waived" || due.state === "cancelled") return { nextDue: null };
    return {
      nextDue: {
        label: due.label,
        leftMinor: Math.max(0, due.amountMinor - due.confirmedMinor),
        currency: due.currency,
        dueOn: due.dueOn,
        state: due.state,
      },
    };
  }
  if (opts.isAdmin) {
    const period = plan.cycle === "once" ? "once" : currentPeriod(opts.timeZone);
    const startsInFuture = plan.cycle === "monthly" && period < plan.startsOn.slice(0, 7);
    const [pendingClaims, billed] = await Promise.all([
      pendingFeeClaims(opts.portalId),
      plan.isActive && !startsInFuture ? dueCountForPeriod(opts.portalId, period) : Promise.resolve(1),
    ]);
    return {
      pendingClaims,
      unbilled: billed === 0 ? { label: period === "once" ? "the course fee" : periodLabel(period) } : null,
    };
  }
  return undefined;
}
