/**
 * Class schedule logic — pure functions, no I/O, shared by the server (data
 * layer, reminders) and the browser (countdown, calendar, roadmap).
 *
 * The governing idea: **time is the source of truth**. A teacher marks a class
 * cancelled or moved because a clock can't know that; a teacher never has to
 * mark a class "done" just because Tuesday happened. Everything derivable from
 * `starts_at + duration_minutes` is derived here, so the roadmap highlights
 * itself as the term goes on.
 */

export type ClassSessionStatus = "scheduled" | "completed" | "cancelled" | "rescheduled";

/** The minimum shape these helpers need — the DB row satisfies it. */
export type ClassSessionLike = {
  starts_at: string;
  duration_minutes: number;
  status: ClassSessionStatus;
  meet_url?: string | null;
};

/**
 * The serializable shape every class surface renders — the DB row narrowed to
 * what the UI needs, with the meeting link already resolved (session link, else
 * the portal's recurring one) so no component has to know that rule.
 */
export type ClassSessionView = ClassSessionLike & {
  id: string;
  title: string;
  topic: string | null;
  status_reason: string | null;
  moved_from: string | null;
  is_published: boolean;
  resolvedMeetUrl: string | null;
};

/**
 * What a session looks like *right now*.
 *   done        — it already finished (or the teacher confirmed it)
 *   live        — happening at this moment
 *   next        — the soonest one still to come (exactly one per schedule)
 *   upcoming    — later than "next"
 *   cancelled   — called off; the slot stays visible with its reason
 *   rescheduled — moved; `moved_from` records where it used to be
 */
export type SessionPhase = "done" | "live" | "next" | "upcoming" | "cancelled" | "rescheduled";

/** Minutes the Join button stays usable after a class was due to end. */
export const JOIN_GRACE_MINUTES = 20;
/** Default lead time before a class when the Join button unlocks. */
export const DEFAULT_JOIN_LEAD_MINUTES = 5;

const MINUTE = 60_000;

export function startMs(session: ClassSessionLike): number {
  return Date.parse(session.starts_at);
}

export function endMs(session: ClassSessionLike): number {
  return startMs(session) + session.duration_minutes * MINUTE;
}

/**
 * The phase of a single session, ignoring its neighbours. `annotateSchedule`
 * upgrades exactly one "upcoming" to "next".
 */
export function sessionPhase(session: ClassSessionLike, now: number): Exclude<SessionPhase, "next"> {
  if (session.status === "cancelled") return "cancelled";
  if (session.status === "rescheduled") return "rescheduled";
  if (session.status === "completed") return "done";

  const start = startMs(session);
  if (!Number.isFinite(start)) return "upcoming";
  if (now >= endMs(session)) return "done";
  if (now >= start) return "live";
  return "upcoming";
}

/** True when this session is close enough (and not over) to open its meeting link. */
export function isJoinable(
  session: ClassSessionLike,
  now: number,
  leadMinutes: number = DEFAULT_JOIN_LEAD_MINUTES
): boolean {
  if (session.status === "cancelled" || session.status === "rescheduled") return false;
  const start = startMs(session);
  if (!Number.isFinite(start)) return false;
  return now >= start - leadMinutes * MINUTE && now <= endMs(session) + JOIN_GRACE_MINUTES * MINUTE;
}

/** The moment the Join button unlocks for a session. */
export function joinOpensAt(
  session: ClassSessionLike,
  leadMinutes: number = DEFAULT_JOIN_LEAD_MINUTES
): number {
  return startMs(session) - leadMinutes * MINUTE;
}

export type AnnotatedSession<T extends ClassSessionLike> = T & {
  phase: SessionPhase;
  /** Position in the roadmap, 1-based, counting every session including skipped ones. */
  index: number;
};

/**
 * Sort a schedule chronologically and tag each entry with its live phase.
 * Cancelled and rescheduled sessions keep their slot (they're part of the story)
 * but are never eligible to become "next".
 */
export function annotateSchedule<T extends ClassSessionLike>(
  sessions: T[],
  now: number = Date.now()
): AnnotatedSession<T>[] {
  const sorted = [...sessions].sort((a, b) => startMs(a) - startMs(b));
  const annotated = sorted.map((session, i) => ({
    ...session,
    phase: sessionPhase(session, now) as SessionPhase,
    index: i + 1,
  }));

  // The soonest session that hasn't finished and wasn't called off becomes "next"
  // — unless it's already live, which is a stronger signal.
  const upcoming = annotated.find((s) => s.phase === "upcoming");
  if (upcoming) upcoming.phase = "next";
  return annotated;
}

/** The session the countdown should point at: the live one, else the next one. */
export function findFocusSession<T extends ClassSessionLike>(
  annotated: AnnotatedSession<T>[]
): AnnotatedSession<T> | null {
  return annotated.find((s) => s.phase === "live") ?? annotated.find((s) => s.phase === "next") ?? null;
}

/** How many classes have actually been held, and how many were planned. */
export function scheduleProgress<T extends ClassSessionLike>(
  annotated: AnnotatedSession<T>[]
): { held: number; cancelled: number; remaining: number; total: number; percent: number } {
  let held = 0;
  let cancelled = 0;
  let remaining = 0;
  for (const s of annotated) {
    if (s.phase === "done") held += 1;
    else if (s.phase === "cancelled") cancelled += 1;
    else remaining += 1;
  }
  const counted = held + remaining; // cancelled classes don't punish the progress bar
  return {
    held,
    cancelled,
    remaining,
    total: annotated.length,
    percent: counted === 0 ? 0 : Math.round((held / counted) * 100),
  };
}

export type Countdown = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  /** True once the target moment has passed. */
  elapsed: boolean;
};

/** Break a duration into d/h/m/s for the countdown display. */
export function countdownParts(targetMs: number, now: number): Countdown {
  const totalMs = targetMs - now;
  const clamped = Math.max(0, totalMs);
  const totalSeconds = Math.floor(clamped / 1000);
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalMs,
    elapsed: totalMs <= 0,
  };
}

/** Compact human phrasing: "in 3 days", "in 2h 40m", "in 45s", "started 5m ago". */
export function humanCountdown(targetMs: number, now: number): string {
  const diff = targetMs - now;
  const abs = Math.abs(diff);
  const mins = Math.round(abs / MINUTE);
  let phrase: string;
  if (abs < MINUTE) phrase = `${Math.max(1, Math.round(abs / 1000))}s`;
  else if (mins < 60) phrase = `${mins}m`;
  else if (mins < 1440) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    phrase = m ? `${h}h ${m}m` : `${h}h`;
  } else {
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    phrase = h ? `${d}d ${h}h` : `${d} day${d === 1 ? "" : "s"}`;
  }
  return diff >= 0 ? `in ${phrase}` : `${phrase} ago`;
}

// ---------------------------------------------------------------------------
// Calendar helpers
// ---------------------------------------------------------------------------

/** Local-date key ("2026-09-05") used to bucket sessions into calendar cells. */
export function dateKey(value: string | number | Date): string {
  const d = value instanceof Date ? value : new Date(value);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * The 6-week grid (42 days) that renders a month, starting on Sunday. Always
 * 42 cells so the calendar never changes height between months — a layout jump
 * on a phone is far more disorienting than a little trailing whitespace.
 */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

/** Group sessions by local date key for fast calendar-cell lookup. */
export function bucketByDate<T extends ClassSessionLike>(sessions: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const s of sessions) {
    const key = dateKey(s.starts_at);
    const bucket = map.get(key);
    if (bucket) bucket.push(s);
    else map.set(key, [s]);
  }
  for (const bucket of map.values()) bucket.sort((a, b) => startMs(a) - startMs(b));
  return map;
}

/** "Sat, 5 Sep · 6:00 PM" — one compact string for cards and lists. */
export function formatSessionTime(iso: string, opts: { withYear?: boolean } = {}): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(opts.withYear ? { year: "numeric" } : {}),
  });
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${date} · ${time}`;
}

/** The viewer's timezone, e.g. "Asia/Karachi" — shown so times are never ambiguous. */
export function localTimezoneLabel(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// Meeting links
// ---------------------------------------------------------------------------

/**
 * Name the meeting service so the button can say "Join Google Meet" instead of
 * the vague "Join meeting". Purely cosmetic — the link is never embedded, only
 * opened, so an unknown host is fine.
 */
export function meetingProvider(url: string | null | undefined): string {
  if (!url) return "meeting";
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "meeting";
  }
  if (host === "meet.google.com") return "Google Meet";
  if (host.endsWith("zoom.us") || host.endsWith("zoom.com")) return "Zoom";
  if (host.endsWith("teams.microsoft.com") || host.endsWith("teams.live.com")) return "Microsoft Teams";
  if (host.endsWith("webex.com")) return "Webex";
  if (host.endsWith("meet.jit.si") || host.endsWith("jitsi.net")) return "Jitsi";
  if (host.endsWith("whereby.com")) return "Whereby";
  if (host.endsWith("discord.gg") || host.endsWith("discord.com")) return "Discord";
  if (host.endsWith("skype.com")) return "Skype";
  return "meeting";
}
