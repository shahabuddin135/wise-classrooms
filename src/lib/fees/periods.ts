/**
 * Fee periods and the state of a due (migration 0031), in plain functions.
 *
 * A period is "YYYY-MM" for a monthly fee and "once" for a one-time fee. Days
 * and months are the classroom's own: a fee due "today" means today where the
 * class is held, not in UTC and not wherever the server happens to run.
 */

export type DueStatus = "open" | "paid" | "waived" | "cancelled";
export type PaymentStatus = "pending" | "confirmed" | "rejected" | "void";

/** What a person needs to know about one due, in one word. */
export type DueState = "paid" | "part" | "waiting" | "due" | "overdue" | "waived" | "cancelled";

/** The calendar date ("YYYY-MM-DD") it is right now in a timezone. */
export function todayIn(timeZone: string | null | undefined, now: number = Date.now()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return new Date(now).toISOString().slice(0, 10);
  }
}

/** The month it is now in a timezone, as a period: "2026-10". */
export function currentPeriod(timeZone: string | null | undefined, now: number = Date.now()): string {
  return todayIn(timeZone, now).slice(0, 7);
}

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonthPeriod(period: string): boolean {
  return MONTH.test(period);
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-10" -> "October 2026"; "once" -> "Course fee". Same text on server and browser. */
export function periodLabel(period: string): string {
  const m = MONTH.exec(period);
  if (!m) return "Course fee";
  return `${MONTH_NAMES[Number(m[2]) - 1]} ${m[1]}`;
}

/** The period n months from this one ("2026-12", +1 -> "2027-01"). */
export function shiftPeriod(period: string, months: number): string {
  const m = MONTH.exec(period);
  if (!m) return period;
  const index = Number(m[1]) * 12 + (Number(m[2]) - 1) + months;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/**
 * What a due is, from its row, the money confirmed against it and whether a
 * claim is waiting. Order matters: a teacher's decision (waived, cancelled)
 * wins, then money, then the calendar.
 */
export function dueState(input: {
  status: DueStatus;
  amountMinor: number;
  confirmedMinor: number;
  pendingClaims: number;
  dueOn: string;
  today: string;
}): DueState {
  if (input.status === "waived") return "waived";
  if (input.status === "cancelled") return "cancelled";
  if (input.status === "paid" || (input.confirmedMinor >= input.amountMinor && input.amountMinor > 0)) return "paid";
  if (input.pendingClaims > 0) return "waiting";
  if (input.confirmedMinor > 0) return "part";
  return input.today > input.dueOn ? "overdue" : "due";
}

/** The words, for everyone. Status is never colour alone (CONSTRAINTS). */
export const DUE_STATE_LABEL: Record<DueState, string> = {
  paid: "Paid",
  part: "Part paid",
  waiting: "Checking payment",
  due: "Due",
  overdue: "Overdue",
  waived: "Waived",
  cancelled: "Cancelled",
};

/** Days from today to a due date (negative once it has passed). */
export function daysUntil(dueOn: string, today: string): number {
  const a = Date.parse(`${dueOn}T00:00:00Z`);
  const b = Date.parse(`${today}T00:00:00Z`);
  return Math.round((a - b) / 86_400_000);
}

export const PAYMENT_METHODS = [
  { value: "easypaisa", label: "Easypaisa" },
  { value: "jazzcash", label: "JazzCash" },
  { value: "raast", label: "Raast" },
  { value: "bank", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];

export function methodLabel(method: string): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? "Other";
}

/** "R-0042": how a receipt number is shown. */
export function receiptLabel(no: number | null | undefined): string {
  return no ? `R-${String(no).padStart(4, "0")}` : "";
}
