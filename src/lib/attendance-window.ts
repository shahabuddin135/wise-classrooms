import { startMs, type ClassSessionLike } from "@/lib/class-schedule";

/** Mirrors attendance_check_in() in migration 0029. Keep the two in step. */
export const CHECK_IN_OPENS_BEFORE_MS = 15 * 60_000;
export const CHECK_IN_CLOSES_AFTER_MS = 30 * 60_000;
export const LATE_AFTER_MS = 10 * 60_000;

export type CheckInWindow = {
  opensAt: number;
  closesAt: number;
  /** The database will accept a check-in right now. */
  open: boolean;
  /** Checking in now would be recorded as late. */
  late: boolean;
  state: "early" | "open" | "closed" | "cancelled";
};

/**
 * When a student may tap "I'm here".
 *
 * The database decides for real; this is so the button can say "opens at 7:45"
 * instead of letting someone press it and be refused.
 */
export function checkInWindow(session: ClassSessionLike, now: number): CheckInWindow {
  const start = startMs(session);
  const opensAt = start - CHECK_IN_OPENS_BEFORE_MS;
  const closesAt = start + (session.duration_minutes ?? 60) * 60_000 + CHECK_IN_CLOSES_AFTER_MS;
  const cancelled = session.status === "cancelled";
  const open = !cancelled && now >= opensAt && now <= closesAt;
  return {
    opensAt,
    closesAt,
    open,
    late: now > start + LATE_AFTER_MS,
    state: cancelled ? "cancelled" : now < opensAt ? "early" : now > closesAt ? "closed" : "open",
  };
}
