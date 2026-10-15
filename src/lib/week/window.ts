import { todayIn } from "@/lib/fees/periods";

/**
 * The week a note covers: the last 7 days up to today, in the classroom's own
 * timezone, filed under the Monday of the current week (migration 0032 keeps
 * one note per student per Monday).
 */
export type WeekWindow = {
  /** First and last day covered, "YYYY-MM-DD". */
  from: string;
  to: string;
  /** The Monday this week's note is filed under. */
  weekStart: string;
  /** Instants for queries: 7 days back from now, and now. */
  sinceIso: string;
  nowIso: string;
};

function addDays(date: string, days: number): string {
  const t = Date.parse(`${date}T00:00:00Z`) + days * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/** Monday of the week a calendar date falls in. */
export function mondayOf(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(date, day === 0 ? -6 : 1 - day);
}

export function weekWindow(timeZone: string | null | undefined, now: number = Date.now()): WeekWindow {
  const to = todayIn(timeZone, now);
  return {
    from: addDays(to, -6),
    to,
    weekStart: mondayOf(to),
    sinceIso: new Date(now - 7 * 86_400_000).toISOString(),
    nowIso: new Date(now).toISOString(),
  };
}

/** Whole days between an instant and now (0 = today), or null for never. */
export function daysSince(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.floor((now - t) / 86_400_000));
}
