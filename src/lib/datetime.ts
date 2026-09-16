/**
 * Date and time formatting for display — deterministic by construction.
 *
 * Formatting with the runtime's defaults (`toLocaleString()` with no locale or
 * timezone) produced different text on the server (UTC, en-US) and in the
 * student's browser (local zone and locale). React compares the two when the
 * page hydrates and throws error #418 when they differ — which is what the
 * class page was doing. It was also wrong in a way people could see: a class at
 * 20:00 UTC rendered as "1:00 · UTC" for a student in UTC+5, the local time
 * under someone else's zone name.
 *
 * Every function here takes an explicit IANA timezone and uses one fixed
 * locale, so the same inputs always give the same text on any machine. Showing
 * the viewer's own local time is done by <LocalTime>, which renders the source
 * zone first (matching the server) and switches to local after mount.
 */

/** Day-before-month ("Sat 19 Sept"), which reads unambiguously worldwide. */
export const APP_LOCALE = "en-GB";
export const DEFAULT_TIME_ZONE = "UTC";

export type DateStyle = "datetime" | "date" | "time" | "weekday-time" | "full";

const OPTIONS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  // "Sat 19 Sept, 8:00 pm"
  datetime: { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true },
  // "Sat 19 Sept"
  date: { weekday: "short", day: "numeric", month: "short" },
  // "8:00 pm"
  time: { hour: "numeric", minute: "2-digit", hour12: true },
  // "Sat, 8:00 pm"
  "weekday-time": { weekday: "short", hour: "numeric", minute: "2-digit", hour12: true },
  // "Saturday 19 September 2026, 8:00 pm"
  full: { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true },
};

/** True for a timezone name the runtime understands. */
export function isValidTimeZone(tz: string | null | undefined): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat(APP_LOCALE, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function zoneOrDefault(tz: string | null | undefined): string {
  return isValidTimeZone(tz) ? tz : DEFAULT_TIME_ZONE;
}

function toDate(value: string | number | Date): Date | null {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Format an instant in an explicit timezone. Returns "" for an invalid date. */
export function formatInZone(
  value: string | number | Date,
  timeZone: string | null | undefined,
  style: DateStyle = "datetime"
): string {
  const d = toDate(value);
  if (!d) return "";
  // en-GB writes "pm"/"am"; keep them lowercase and tidy.
  return new Intl.DateTimeFormat(APP_LOCALE, { ...OPTIONS[style], timeZone: zoneOrDefault(timeZone) })
    .format(d)
    .replace(/ /g, " ");
}

/** Short zone label for an instant: "UTC", "GMT+5", "GMT-4". */
export function zoneLabel(value: string | number | Date, timeZone: string | null | undefined): string {
  const d = toDate(value);
  if (!d) return "";
  const part = new Intl.DateTimeFormat(APP_LOCALE, { timeZone: zoneOrDefault(timeZone), timeZoneName: "short" })
    .formatToParts(d)
    .find((p) => p.type === "timeZoneName");
  return part?.value ?? zoneOrDefault(timeZone);
}

/** The wall-clock offset of a zone at an instant, in minutes east of UTC. */
export function offsetMinutes(value: string | number | Date, timeZone: string | null | undefined): number {
  const d = toDate(value);
  if (!d) return 0;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zoneOrDefault(timeZone),
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(d.getTime() / 1000) * 1000) / 60_000);
}

/** Whether two zones show the same wall-clock time at this instant. */
export function sameWallClock(
  value: string | number | Date,
  zoneA: string | null | undefined,
  zoneB: string | null | undefined
): boolean {
  return offsetMinutes(value, zoneA) === offsetMinutes(value, zoneB);
}

/**
 * "just now", "5m ago", "3h ago", "2d ago" — or a date once it's older than a
 * week. `now` is explicit so callers control determinism.
 */
export function relativeFrom(value: string | number | Date, now: number, timeZone?: string | null): string {
  const d = toDate(value);
  if (!d) return "";
  const seconds = Math.round((now - d.getTime()) / 1000);
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatInZone(d, timeZone, "date");
}

/** The viewer's timezone, in the browser. Falls back to UTC anywhere it can't be read. */
export function viewerTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTimeZone(tz) ? tz : DEFAULT_TIME_ZONE;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}
