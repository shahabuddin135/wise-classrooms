import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { formatInZone, zoneLabel } from "@/lib/datetime";
import { utcToZonedParts, zonedTimeToUtc } from "@/lib/schedule/recurrence";
import { emailConfigured } from "@/lib/email/resend";
import { isEmailable } from "@/lib/email/template";
import type { NotificationType } from "@/lib/supabase/database.types";
import type { ToolContext } from "../tool-types";
import type { Notifies } from "./token";

/**
 * The pieces every proposal tool needs, and the lookups it makes through the
 * teacher's own client (so RLS decides, exactly as on the page).
 *
 * Lookups sit behind a `Lookups` object so the tools' logic can be tested with
 * fakes: what a proposal says and refuses is the part worth testing, and it
 * should not need a database to test it.
 */

export const dateStr = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Dates are YYYY-MM-DD.");
export const timeStr = z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Times are HH:MM, 24-hour.");

/** Models often send null or "" for a field they mean to leave out. Treat both as absent. */
export function dropEmpty(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== null && v !== ""));
}

/** An instant from a date and time in the classroom's zone, or null if they don't make one. */
export function zoned(date: string, time: string, timeZone: string): number | null {
  const ms = zonedTimeToUtc(date, time, timeZone);
  return Number.isFinite(ms) ? ms : null;
}

/** "Monday, 5 October 2026 at 9:00 pm (GMT+5)": what a teacher reads on a card. */
export function longWhen(ms: number | string, timeZone: string): string {
  return `${formatInZone(ms, timeZone, "full")} (${zoneLabel(ms, timeZone)})`;
}

/** "Sat 19 Sept, 8:00 pm": for a row in a list, where the zone is named once above. */
export function rowWhen(ms: number | string, timeZone: string): string {
  return formatInZone(ms, timeZone, "datetime");
}

/** The wall-clock time an instant shows in a zone ("21:00"), to keep it when only the day moves. */
export function timeOfDay(iso: string, timeZone: string): string {
  return utcToZonedParts(Date.parse(iso), timeZone).time;
}

/**
 * Move an instant by days and hours the way a person means it.
 *
 * Days move on the calendar in the classroom's zone, keeping the wall-clock
 * time: "two days later" at 20:00 is 20:00, even across a clock change, when
 * the gap in absolute time is 47 or 49 hours. Hours then move absolutely.
 */
export function shiftInZone(iso: string, days: number, hours: number, timeZone: string): number | null {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  let result = ms;
  if (days) {
    const { date, time } = utcToZonedParts(ms, timeZone);
    const [y, m, d] = date.split("-").map(Number) as [number, number, number];
    const shifted = new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
    const moved = zonedTimeToUtc(shifted, time, timeZone);
    if (!Number.isFinite(moved)) return null;
    result = moved;
  }
  return result + hours * 3_600_000;
}

export type Lookups = {
  /** A class in this classroom, through the teacher's RLS. */
  findClass(ctx: ToolContext, id: string): Promise<{ id: string; title: string } | null>;
  /** Active students, who are the ones notified. */
  activeStudents(ctx: ToolContext): Promise<number>;
  /** Whether email is set up for this deployment at all. */
  emailOn(): boolean;
  now(): number;
};

export const realLookups: Lookups = {
  async findClass(ctx, id) {
    if (!z.string().uuid().safeParse(id).success) return null;
    const supabase = await createClient();
    const { data } = await supabase
      .from("class_sessions")
      .select("id, title")
      .eq("portal_id", ctx.portalId)
      .eq("id", id)
      .maybeSingle<{ id: string; title: string }>();
    return data ?? null;
  },
  async activeStudents(ctx) {
    const supabase = await createClient();
    const { count } = await supabase
      .from("portal_members")
      .select("user_id", { count: "exact", head: true })
      .eq("portal_id", ctx.portalId)
      .eq("role", "student")
      .eq("status", "active");
    return count ?? 0;
  },
  emailOn: () => emailConfigured(),
  now: () => Date.now(),
};

/**
 * Who hears about a change, said the way the card says it. Computed from the
 * same facts the action uses when it notifies: the type, whether it is
 * emailable, and whether email is configured at all.
 */
export function notice(
  type: NotificationType,
  count: number,
  lookups: Pick<Lookups, "emailOn">,
  who: "students" | "members" = "students"
): { notifies: Notifies; warning: string } {
  const email = lookups.emailOn() && isEmailable(type);
  if (count === 0) {
    return { notifies: "none", warning: who === "members" ? "Nobody else is in the classroom yet, so nobody is notified." : "No students have joined yet, so nobody is notified." };
  }
  const [one, many] = who === "members" ? ["person", "people"] : ["student", "students"];
  const subject = count === 1 ? `1 ${one} gets` : `${count} ${many} get`;
  return email
    ? { notifies: "in_app_and_email", warning: `${subject} a notification and an email.` }
    : { notifies: "in_app", warning: `${subject} a notification in the app.` };
}

/** First readable problem from a Zod error, for a refusal the model can pass on. */
export { describeZodError as firstIssue } from "../tool-types";

export const q = (s: string) => `“${s}”`;
