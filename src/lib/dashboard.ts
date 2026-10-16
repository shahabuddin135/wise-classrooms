import { startMs, type ClassSessionLike } from "@/lib/class-schedule";
import type { SubmissionStatus } from "@/lib/supabase/database.types";

/**
 * The classroom overview's rules, without I/O, so they can be tested: which
 * week of the course a class is in, how submissions tally per assignment, what
 * the pill on a due row says, and which recent things make the activity list.
 */

const WEEK_MS = 7 * 86_400_000;

/**
 * "Week 7": the week of the course a class falls in, counted from the first
 * class that was not cancelled. Null when there is nothing to count from.
 */
export function courseWeek(sessions: ClassSessionLike[], target: ClassSessionLike): number | null {
  const starts = sessions
    .filter((s) => s.status !== "cancelled")
    .map(startMs)
    .filter(Number.isFinite);
  if (starts.length === 0) return null;
  const first = Math.min(...starts);
  const at = startMs(target);
  if (!Number.isFinite(at) || at < first) return null;
  return Math.floor((at - first) / WEEK_MS) + 1;
}

export type SubmissionTally = {
  /** Handed in at least once (anything but a draft). */
  submitted: number;
  /** Waiting for the teacher: submitted or under review. */
  toReview: number;
};

/** Per-assignment counts from submission rows, for the teacher's due list. */
export function tallySubmissions(rows: { assignment_id: string; status: SubmissionStatus }[]): Map<string, SubmissionTally> {
  const out = new Map<string, SubmissionTally>();
  for (const r of rows) {
    if (r.status === "draft") continue;
    const t = out.get(r.assignment_id) ?? { submitted: 0, toReview: 0 };
    t.submitted += 1;
    if (r.status === "submitted" || r.status === "under_review") t.toReview += 1;
    out.set(r.assignment_id, t);
  }
  return out;
}

export type PillTone = "brand" | "neutral" | "success" | "warning" | "danger";
export type DuePill = { label: string; tone: PillTone };

/**
 * The pill on a due row. A teacher sees what is waiting for them; a student
 * sees where their own work stands. Always a word, never only a colour.
 */
export function duePill(opts: {
  isAdmin: boolean;
  dueAt: string | null;
  now: number;
  tally?: SubmissionTally;
  mine?: SubmissionStatus | null;
}): DuePill {
  const due = opts.dueAt ? Date.parse(opts.dueAt) : null;
  const past = due !== null && due < opts.now;

  if (opts.isAdmin) {
    const n = opts.tally?.toReview ?? 0;
    if (n > 0) return { label: `${n} to review`, tone: "warning" };
    if (due === null) return { label: "No due date", tone: "neutral" };
    return past ? { label: "Past due", tone: "neutral" } : { label: "Upcoming", tone: "brand" };
  }

  switch (opts.mine) {
    case "approved":
      return { label: "Approved", tone: "success" };
    case "needs_changes":
      return { label: "Changes asked", tone: "warning" };
    case "rejected":
      return { label: "Not accepted", tone: "danger" };
    case "submitted":
    case "under_review":
      return { label: "Submitted", tone: "success" };
    default:
      return past ? { label: "Late", tone: "danger" } : { label: "To do", tone: "brand" };
  }
}

export type ActivityKind = "submission" | "review" | "announcement" | "assignment" | "media" | "resource" | "member";

export type ActivityItem = {
  /** Unique across kinds, e.g. "submission:<id>". */
  id: string;
  kind: ActivityKind;
  /** Who did it, when it was a person; null for things the class received. */
  actor: string | null;
  avatarUrl: string | null;
  /** What happened, in a few words: "submitted", "New announcement:". */
  verb: string;
  /** What it happened to, shown a little stronger. */
  object: string | null;
  at: string;
  href: string | null;
};

/** The newest few, newest first, each once. Unparseable times sink. */
export function latestActivity(items: ActivityItem[], limit = 4): ActivityItem[] {
  const seen = new Set<string>();
  const time = (i: ActivityItem) => {
    const t = Date.parse(i.at);
    return Number.isFinite(t) ? t : -Infinity;
  };
  return [...items]
    .sort((a, b) => time(b) - time(a))
    .filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)))
    .slice(0, limit);
}
