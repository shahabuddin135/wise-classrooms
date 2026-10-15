import { isValidTimeZone, offsetMinutes } from "@/lib/datetime";

/**
 * Recurring class times.
 *
 * A series is "every Saturday and Sunday at 20:00 in Asia/Karachi from 5 Sep to
 * 18 Dec". The wall-clock time is fixed in the series' own IANA zone and each
 * occurrence is converted to an absolute instant separately, so a series set in
 * a zone with daylight saving stays at 20:00 local across the change instead of
 * drifting an hour. Occurrences are stored as real class_sessions rows (content
 * attaches to them), so this module only has to answer "which instants".
 *
 * The rule is a strict subset of RFC 5545 RRULE, enough for a timetable:
 *   FREQ=WEEKLY;INTERVAL=n;BYDAY=MO,WE;UNTIL=YYYYMMDD   or   ;COUNT=n
 *   FREQ=DAILY;INTERVAL=n;UNTIL=… / COUNT=…
 * Anything else is refused rather than half-understood. Pure: shared by the
 * server (writes) and the browser (the "this will create…" preview).
 */

export const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export type Rule = {
  freq: "WEEKLY" | "DAILY";
  interval: number;
  /** WEEKLY only; at least one day. */
  byDay: Weekday[];
  /** Last date (inclusive) in the series' zone, YYYY-MM-DD. */
  until: string | null;
  count: number | null;
};

export type SeriesSpec = {
  rule: Rule;
  /** First date in the series' zone, YYYY-MM-DD. */
  startDate: string;
  /** Wall-clock start, HH:MM (24h). */
  startTime: string;
  timeZone: string;
};

/** Hard cap on occurrences in one series — a term is a few dozen classes. */
export const MAX_OCCURRENCES = 200;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseRule(text: string): Parsed<Rule> {
  const parts = new Map<string, string>();
  for (const piece of text.trim().replace(/^RRULE:/i, "").split(";")) {
    if (!piece) continue;
    const [k, v, extra] = piece.split("=");
    if (!k || v === undefined || extra !== undefined) return { ok: false, error: `Malformed rule part "${piece}"` };
    const key = k.toUpperCase();
    if (parts.has(key)) return { ok: false, error: `Repeated rule part ${key}` };
    parts.set(key, v.toUpperCase());
  }
  const allowed = new Set(["FREQ", "INTERVAL", "BYDAY", "UNTIL", "COUNT", "WKST"]);
  for (const key of parts.keys()) if (!allowed.has(key)) return { ok: false, error: `Unsupported rule part ${key}` };

  const freq = parts.get("FREQ");
  if (freq !== "WEEKLY" && freq !== "DAILY") return { ok: false, error: "Only weekly and daily repeats are supported" };
  if (parts.has("WKST") && parts.get("WKST") !== "MO") return { ok: false, error: "Weeks start on Monday" };

  const interval = parts.has("INTERVAL") ? Number(parts.get("INTERVAL")) : 1;
  if (!Number.isInteger(interval) || interval < 1 || interval > 52) return { ok: false, error: "Interval must be 1 to 52" };

  let byDay: Weekday[] = [];
  if (freq === "WEEKLY") {
    const days = (parts.get("BYDAY") ?? "").split(",").filter(Boolean);
    if (days.length === 0) return { ok: false, error: "Pick at least one day" };
    for (const d of days) if (!WEEKDAYS.includes(d as Weekday)) return { ok: false, error: `Unknown day ${d}` };
    byDay = WEEKDAYS.filter((d) => days.includes(d));
  } else if (parts.has("BYDAY")) {
    return { ok: false, error: "Daily repeats don't take days" };
  }

  let until: string | null = null;
  if (parts.has("UNTIL")) {
    const m = /^(\d{4})(\d{2})(\d{2})(T\d{6}Z?)?$/.exec(parts.get("UNTIL")!);
    if (!m) return { ok: false, error: "UNTIL must be a date" };
    until = `${m[1]}-${m[2]}-${m[3]}`;
    if (!validDate(until)) return { ok: false, error: "UNTIL is not a real date" };
  }
  let count: number | null = null;
  if (parts.has("COUNT")) {
    count = Number(parts.get("COUNT"));
    if (!Number.isInteger(count) || count < 1 || count > MAX_OCCURRENCES) {
      return { ok: false, error: `COUNT must be 1 to ${MAX_OCCURRENCES}` };
    }
  }
  if (until && count) return { ok: false, error: "Use an end date or a number of classes, not both" };
  if (!until && !count) return { ok: false, error: "A series needs an end date or a number of classes" };

  return { ok: true, value: { freq, interval, byDay, until, count } };
}

export function formatRule(rule: Rule): string {
  const parts = [`FREQ=${rule.freq}`];
  if (rule.interval !== 1) parts.push(`INTERVAL=${rule.interval}`);
  if (rule.freq === "WEEKLY") parts.push(`BYDAY=${rule.byDay.join(",")}`);
  if (rule.until) parts.push(`UNTIL=${rule.until.replace(/-/g, "")}`);
  if (rule.count) parts.push(`COUNT=${rule.count}`);
  return parts.join(";");
}

function validDate(s: string): boolean {
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!));
  return d.getUTCFullYear() === +m[1]! && d.getUTCMonth() === +m[2]! - 1 && d.getUTCDate() === +m[3]!;
}

/**
 * The absolute instant of a wall-clock time in a zone. In the spring-forward gap
 * (a time that doesn't exist that day) it lands just after the gap, which is
 * what a person means by "8:30 on the night the clocks change".
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): number {
  const d = DATE_RE.exec(date);
  const t = TIME_RE.exec(time);
  if (!d || !t) return NaN;
  // Treat the wall time as if it were UTC, then correct by the zone's offset.
  // The offset can differ either side of a DST change, so check the guess.
  const naive = Date.UTC(+d[1]!, +d[2]! - 1, +d[3]!, +t[1]!, +t[2]!);
  const o1 = offsetMinutes(naive, timeZone);
  const guess = naive - o1 * 60_000;
  const o2 = offsetMinutes(guess, timeZone);
  if (o2 === o1) return guess; // includes the repeated hour at fall-back: its first occurrence
  const retry = naive - o2 * 60_000;
  if (offsetMinutes(retry, timeZone) === o2) return retry;
  return Math.max(guess, retry); // spring-forward gap: the time doesn't exist, use just after
}

/** The date and wall-clock time of an instant in a zone: { date: "YYYY-MM-DD", time: "HH:MM" }. */
export function utcToZonedParts(ms: number, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: isValidTimeZone(timeZone) ? timeZone : "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(ms);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

const DAY = 86_400_000;
/** 0 = Monday … 6 = Sunday, for a calendar date. */
const weekdayIndex = (dayMs: number) => (new Date(dayMs).getUTCDay() + 6) % 7;

export type ExpandResult = Parsed<{ starts: number[]; truncated: boolean }>;

/** Every start instant of a series, oldest first. */
export function expandSeries(spec: SeriesSpec): ExpandResult {
  if (!validDate(spec.startDate)) return { ok: false, error: "Pick a start date" };
  if (!TIME_RE.test(spec.startTime)) return { ok: false, error: "Pick a start time" };
  if (!isValidTimeZone(spec.timeZone)) return { ok: false, error: "Pick a time zone" };
  const { rule } = spec;
  if (rule.until && rule.until < spec.startDate) return { ok: false, error: "The end date is before the start date" };

  const m = DATE_RE.exec(spec.startDate)!;
  const firstDay = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!);
  const firstWeekMonday = firstDay - weekdayIndex(firstDay) * DAY;
  const lastDay = rule.until ? Date.parse(`${rule.until}T00:00:00Z`) : Infinity;
  const wanted = rule.count ?? MAX_OCCURRENCES;

  const starts: number[] = [];
  let truncated = false;
  // Two years of days is far past any real term, and bounds the loop.
  for (let day = firstDay; day <= lastDay && day < firstDay + 730 * DAY; day += DAY) {
    let include: boolean;
    if (rule.freq === "DAILY") {
      include = Math.round((day - firstDay) / DAY) % rule.interval === 0;
    } else {
      const week = Math.floor((day - firstWeekMonday) / (7 * DAY));
      include = week % rule.interval === 0 && rule.byDay.includes(WEEKDAYS[weekdayIndex(day)]!);
    }
    if (!include) continue;
    if (starts.length >= wanted) {
      truncated = !rule.count;
      break;
    }
    const date = new Date(day).toISOString().slice(0, 10);
    starts.push(zonedTimeToUtc(date, spec.startTime, spec.timeZone));
  }
  if (starts.length === 0) return { ok: false, error: "Those settings don't produce any classes" };
  return { ok: true, value: { starts, truncated } };
}

const DAY_NAMES: Record<Weekday, string> = { MO: "Mon", TU: "Tue", WE: "Wed", TH: "Thu", FR: "Fri", SA: "Sat", SU: "Sun" };

/** "Every Sat and Sun at 20:00", "Every 2 weeks on Mon at 18:30", "Every day at 09:00". */
export function describeRule(rule: Rule, startTime: string): string {
  const every = rule.interval === 1 ? "Every" : `Every ${rule.interval}`;
  if (rule.freq === "DAILY") return `${every} ${rule.interval === 1 ? "day" : "days"} at ${startTime}`;
  const names = rule.byDay.map((d) => DAY_NAMES[d]);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  return rule.interval === 1 ? `Every ${list} at ${startTime}` : `${every} weeks on ${list} at ${startTime}`;
}
