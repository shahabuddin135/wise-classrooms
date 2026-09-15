import { formatInZone } from "./datetime";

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
  moved_from?: string | null;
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
  series_id: string | null;
  /** Changed by hand, so its series no longer re-times it. */
  detached: boolean;
};

/**
 * What a session looks like *right now*.
 *   done        — it already finished (or the teacher confirmed it)
 *   live        — happening at this moment
 *   next        — the soonest one still to come (exactly one per schedule)
 *   upcoming    — later than "next"
 *   cancelled   — called off; the slot stays visible with its reason
 *
 * A MOVED class (status "rescheduled") has no phase of its own: it still
 * happens, at its new time, so the clock decides as for any other class and
 * `wasMoved` says whether to show where it used to be. (It was once its own
 * phase, which meant a moved class could never be "next" or joined.)
 */
export type SessionPhase = "done" | "live" | "next" | "upcoming" | "cancelled";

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
  if (session.status === "cancelled" || session.status === "completed") return false;
  const start = startMs(session);
  if (!Number.isFinite(start)) return false;
  return now >= start - leadMinutes * MINUTE && now <= endMs(session) + JOIN_GRACE_MINUTES * MINUTE;
}

/**
 * Whether to show a class as moved. Requires a real earlier slot: a row whose
 * moved_from equals its own start time (possible in data entered by hand) was
 * never actually moved.
 */
export function wasMoved(session: ClassSessionLike): boolean {
  if (session.status !== "rescheduled" || !session.moved_from) return false;
  const from = Date.parse(session.moved_from);
  return Number.isFinite(from) && from !== startMs(session);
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
 * Cancelled sessions keep their slot (they're part of the story) but are never
 * eligible to become "next"; moved ones are just classes at their new time.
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

/**
 * "Sat 19 Sept, 8:00 pm" in an explicit timezone (default UTC).
 *
 * Deterministic on purpose — see src/lib/datetime.ts. For text a student reads
 * in the browser, render <LocalTime> instead, which shows their own zone.
 */
export function formatSessionTime(iso: string, timeZone: string | null = "UTC"): string {
  return formatInZone(iso, timeZone, "datetime");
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

// ---------------------------------------------------------------------------
// Urgency
// ---------------------------------------------------------------------------

/**
 * How loudly a countdown should present itself. One rule shared by the class
 * countdown and assignment due dates, so "soon" means the same thing wherever a
 * number is ticking down — and so the colour is never the only cue (callers pair
 * it with an icon and a word).
 */
export type Urgency = "overdue" | "imminent" | "soon" | "near" | "later";

const URGENCY_THRESHOLDS: [Urgency, number][] = [
  ["imminent", 15 * MINUTE],
  ["soon", 60 * MINUTE],
  ["near", 24 * 60 * MINUTE],
];

/** Classify the time remaining until `targetMs`. */
export function urgencyOf(targetMs: number, now: number): Urgency {
  const remaining = targetMs - now;
  if (remaining <= 0) return "overdue";
  for (const [tier, limit] of URGENCY_THRESHOLDS) {
    if (remaining <= limit) return tier;
  }
  return "later";
}

/** Token-based classes per tier. Light and dark both resolve through the vars. */
export const URGENCY_CLASS: Record<Urgency, { text: string; chip: string }> = {
  overdue: { text: "text-danger", chip: "bg-danger/10 text-danger" },
  imminent: { text: "text-danger", chip: "bg-danger/10 text-danger" },
  soon: { text: "text-warning", chip: "bg-warning/10 text-warning" },
  near: { text: "text-primary", chip: "bg-primary-soft text-primary" },
  later: { text: "text-foreground", chip: "bg-muted text-muted-foreground" },
};
