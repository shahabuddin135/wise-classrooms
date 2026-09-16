import { utcToZonedParts, zonedTimeToUtc } from "./recurrence";

/**
 * Changing the classroom's time zone, keeping the clock.
 *
 * A class is stored as an absolute instant, so switching the zone a classroom
 * schedules in normally changes nothing: a class at 20:00 UTC simply reads
 * "1:00 am" to a teacher in Karachi. That is right when the times were always
 * correct and the label was wrong — and wrong when the teacher meant "8 in the
 * evening" all along and typed it into a form that was quietly working in UTC.
 *
 * This plans the second case: every future class keeps its wall-clock time and
 * moves to the instant that time means in the new zone. Past and in-progress
 * classes are never touched — they happened when they happened. Seconds are
 * dropped (classes start on a minute), and a class whose instant doesn't change
 * is left out, so an unchanged schedule writes nothing.
 *
 * Pure, so the browser can preview exactly what the server will write.
 */

export type RetimeSession = { id: string; title: string; starts_at: string };
export type RetimeMove = { id: string; title: string; from: string; to: string };

export function planZoneRetime(args: {
  sessions: RetimeSession[];
  /** The zone the times were entered in. */
  fromZone: string;
  /** The zone they should mean instead. */
  toZone: string;
  now: number;
}): RetimeMove[] {
  const { sessions, fromZone, toZone, now } = args;
  if (!fromZone || !toZone || fromZone === toZone) return [];

  const moves: RetimeMove[] = [];
  for (const s of sessions) {
    const ms = Date.parse(s.starts_at);
    if (!Number.isFinite(ms) || ms <= now) continue;
    const { date, time } = utcToZonedParts(ms, fromZone);
    const next = zonedTimeToUtc(date, time, toZone);
    if (!Number.isFinite(next) || next === ms) continue;
    moves.push({ id: s.id, title: s.title, from: new Date(ms).toISOString(), to: new Date(next).toISOString() });
  }
  return moves;
}
