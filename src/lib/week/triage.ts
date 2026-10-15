/**
 * Who needs the teacher this week, and why, in plain words (MEMORY D44, D45).
 *
 * Pure: facts in, a score and reasons out, so the ranking can be tested and
 * explained. Every reason is something the classroom recorded; nothing is
 * inferred from a feeling. A class with no register taken does not count
 * against anyone (the same rule as the attendance streak, D42).
 */

export type FeeFact =
  | { state: "none" }
  | { state: "overdue" | "due" | "part" | "waiting" | "paid" | "waived" | "cancelled" | "unbilled"; label: string; leftMinor: number; currency: string; dueOn: string };

export type StudentSignals = {
  userId: string;
  name: string;
  isGuest: boolean;
  /** Classes in the window whose register was taken, from this student's marks. */
  classes: { held: number; attended: number; late: number; absent: number; excused: number };
  work: {
    /** Work due in the window. */
    due: number;
    handedIn: number;
    missingThisWeek: { title: string; dueAt: string }[];
    /** Due in the 3 weeks before the window and still not handed in. */
    stillMissing: { title: string; dueAt: string }[];
    sentBack: { title: string }[];
  };
  quizzes: { passed: number; notPassed: { title: string }[] };
  /** Days since they last had the classroom open; null if never. */
  lastSeenDays: number | null;
  fee: FeeFact;
  /** Days since a note last went home; null if never. */
  lastNoteDays: number | null;
};

export type Reason = { key: string; text: string };

export type Triage = {
  score: number;
  /** "needs-you" first, then "watch", then "fine". */
  level: "needs-you" | "watch" | "fine";
  concerns: Reason[];
  good: Reason[];
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function triage(s: StudentSignals, money: (minor: number, currency: string) => string): Triage {
  const concerns: (Reason & { weight: number })[] = [];
  const good: Reason[] = [];
  const { classes, work, quizzes } = s;

  if (classes.absent > 0) {
    concerns.push({ key: "absent", weight: 3 * classes.absent, text: `Missed ${classes.absent} of ${plural(classes.held, "class", "classes")}` });
  }
  if (classes.late > 0) {
    concerns.push({ key: "late", weight: classes.late, text: `Late to ${plural(classes.late, "class", "classes")}` });
  }
  if (work.missingThisWeek.length > 0) {
    const n = work.missingThisWeek.length;
    concerns.push({ key: "missing", weight: 2 * n, text: `Didn't hand in ${n} of ${plural(work.due, "task")} due this week` });
  }
  if (work.stillMissing.length > 0) {
    const n = work.stillMissing.length;
    concerns.push({ key: "older", weight: Math.min(n, 3), text: `${plural(n, "older task")} still not handed in` });
  }
  if (work.sentBack.length > 0) {
    concerns.push({ key: "sent-back", weight: work.sentBack.length, text: `${plural(work.sentBack.length, "task")} sent back for changes` });
  }
  if (quizzes.notPassed.length > 0) {
    concerns.push({ key: "quiz", weight: 1, text: `Hasn't passed the ${quizzes.notPassed[0]!.title} quiz yet` });
  }
  if (s.lastSeenDays === null) {
    concerns.push({ key: "unseen", weight: 3, text: "Hasn't opened the classroom yet" });
  } else if (s.lastSeenDays >= 7) {
    concerns.push({ key: "unseen", weight: s.lastSeenDays >= 14 ? 5 : 3, text: `Not seen for ${s.lastSeenDays} days` });
  }
  if (s.fee.state === "overdue") {
    concerns.push({ key: "fee", weight: 2, text: `Fee overdue: ${money(s.fee.leftMinor, s.fee.currency)}` });
  }
  if (s.lastNoteDays === null || s.lastNoteDays >= 14) {
    concerns.push({ key: "no-note", weight: 1, text: s.lastNoteDays === null ? "No note home yet" : `No note home in ${s.lastNoteDays} days` });
  }

  if (classes.held > 0 && classes.attended === classes.held) good.push({ key: "all-classes", text: "Came to every class" });
  if (work.due > 0 && work.missingThisWeek.length === 0) good.push({ key: "all-work", text: "Handed in everything due" });
  if (quizzes.passed > 0) good.push({ key: "quizzes", text: `Passed ${plural(quizzes.passed, "quiz", "quizzes")}` });

  concerns.sort((a, b) => b.weight - a.weight);
  const score = concerns.reduce((sum, c) => sum + c.weight, 0);
  return {
    score,
    level: score >= 4 ? "needs-you" : score >= 1 && concerns.some((c) => c.key !== "no-note") ? "watch" : "fine",
    concerns: concerns.map(({ key, text }) => ({ key, text })),
    good,
  };
}

/** Worst first; ties by name, so the list is stable from week to week. */
export function rankStudents<T extends StudentSignals>(
  list: T[],
  money: (minor: number, currency: string) => string
): (T & { triage: Triage })[] {
  return list
    .map((s) => ({ ...s, triage: triage(s, money) }))
    .sort((a, b) => b.triage.score - a.triage.score || a.name.localeCompare(b.name));
}
