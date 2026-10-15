import "server-only";
import { createClient } from "@/lib/supabase/server";
import { daysSince, weekWindow, type WeekWindow } from "@/lib/week/window";
import { rankStudents, type FeeFact, type StudentSignals, type Triage } from "@/lib/week/triage";
import { familyToken, familyUrl, hashToken } from "@/lib/week/family-link";
import { getFeeBoard, getFeePlan } from "@/lib/data/fees";
import { currentPeriod } from "@/lib/fees/periods";
import { formatMoney } from "@/lib/fees/money";

/**
 * The weekly round (P20): every active student's week, from what the
 * classroom already records, ranked so the ones who need the teacher come
 * first. Read through the teacher's own session (RLS shows them their
 * classroom and nothing else).
 */

const missingTable = (e: { code?: string } | null | undefined) =>
  e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST202" || e?.code === "42703";

const OLDER_WORK_DAYS = 21;
const HANDED_IN = new Set(["submitted", "under_review", "needs_changes", "approved", "rejected"]);

export type WeekStudent = StudentSignals & {
  triage: Triage;
  /** What was recorded for this week already. */
  saved: { status: "sent" | "skipped"; channel: string | null; body: string; updatedAt: string } | null;
  /** The family link: the URL if the server can still make it, or stale when its key changed. */
  link: { url: string | null; createdAt: string; lastOpenedAt: string | null } | null;
};

export type WeekRound = {
  /** False while migration 0032 is unapplied. */
  available: boolean;
  window: WeekWindow;
  nextClass: { title: string; startsAt: string } | null;
  students: WeekStudent[];
  measure: { families: number; heardFrom14: number; sentThisWeek: number };
};

type Supabase = Awaited<ReturnType<typeof createClient>>;

export async function getWeekRound(portalId: string, timeZone: string | null, now: number = Date.now()): Promise<WeekRound> {
  const supabase = await createClient();
  const window = weekWindow(timeZone, now);
  const empty: WeekRound = { available: true, window, nextClass: null, students: [], measure: { families: 0, heardFrom14: 0, sentThisWeek: 0 } };

  const [members, notesRes] = await Promise.all([
    supabase
      .from("portal_members")
      .select("user_id")
      .eq("portal_id", portalId)
      .eq("status", "active")
      .eq("role", "student")
      .returns<{ user_id: string }[]>(),
    supabase
      .from("weekly_notes")
      .select("user_id, week_start, status, channel, body, updated_at")
      .eq("portal_id", portalId)
      .gte("week_start", shiftDate(window.weekStart, -35))
      .returns<{ user_id: string; week_start: string; status: "sent" | "skipped"; channel: string | null; body: string; updated_at: string }[]>(),
  ]);
  if (missingTable(notesRes.error)) return { ...empty, available: false };
  const ids = (members.data ?? []).map((m) => m.user_id);
  if (!ids.length) return empty;

  const sinceOlder = new Date(Date.parse(window.sinceIso) - OLDER_WORK_DAYS * 86_400_000).toISOString();
  const [people, sessions, nextClass, work, quizzes, fees, links] = await Promise.all([
    profilesFor(supabase, ids),
    supabase
      .from("class_sessions")
      .select("id, starts_at, duration_minutes")
      .eq("portal_id", portalId)
      .eq("is_published", true)
      .neq("status", "cancelled")
      .gte("starts_at", window.sinceIso)
      .lte("starts_at", window.nowIso)
      .returns<{ id: string; starts_at: string; duration_minutes: number }[]>(),
    supabase
      .from("class_sessions")
      .select("title, starts_at")
      .eq("portal_id", portalId)
      .eq("is_published", true)
      .neq("status", "cancelled")
      .gt("starts_at", window.nowIso)
      .order("starts_at")
      .limit(1)
      .maybeSingle<{ title: string; starts_at: string }>(),
    supabase
      .from("assignments")
      .select("id, title, due_at")
      .eq("portal_id", portalId)
      .in("status", ["published", "closed"])
      .gte("due_at", sinceOlder)
      .lte("due_at", window.nowIso)
      .returns<{ id: string; title: string; due_at: string }[]>(),
    quizFacts(supabase, portalId, window.sinceIso),
    feeFacts(portalId, timeZone),
    supabase
      .from("family_links")
      .select("id, user_id, token_hash, created_at, last_opened_at")
      .eq("portal_id", portalId)
      .is("revoked_at", null)
      .returns<{ id: string; user_id: string; token_hash: string; created_at: string; last_opened_at: string | null }[]>(),
  ]);

  // Classes that have ended, and the marks on them. A class nobody took a
  // register for counts for nobody (D42).
  const ended = (sessions.data ?? []).filter((s) => Date.parse(s.starts_at) + s.duration_minutes * 60_000 <= now);
  const { data: marks } = ended.length
    ? await supabase
        .from("class_attendance")
        .select("class_session_id, user_id, status")
        .in("class_session_id", ended.map((s) => s.id))
        .returns<{ class_session_id: string; user_id: string; status: "present" | "late" | "absent" | "excused" }[]>()
    : { data: [] as { class_session_id: string; user_id: string; status: "present" | "late" | "absent" | "excused" }[] };

  const assignments = work.data ?? [];
  const { data: subs } = assignments.length
    ? await supabase
        .from("submissions")
        .select("assignment_id, student_id, status")
        .in("assignment_id", assignments.map((a) => a.id))
        .returns<{ assignment_id: string; student_id: string; status: string }[]>()
    : { data: [] as { assignment_id: string; student_id: string; status: string }[] };
  const subBy = new Map((subs ?? []).map((s) => [`${s.assignment_id}:${s.student_id}`, s.status]));

  const notes = notesRes.data ?? [];
  const signals: (StudentSignals & { saved: WeekStudent["saved"]; link: WeekStudent["link"] })[] = ids.map((userId) => {
    const person = people.get(userId) ?? { name: "Student", isGuest: false, lastSeenAt: null };

    const classes = { held: 0, attended: 0, late: 0, absent: 0, excused: 0 };
    for (const m of (marks ?? []).filter((m) => m.user_id === userId)) {
      if (m.status === "excused") classes.excused += 1;
      else {
        classes.held += 1;
        if (m.status === "present" || m.status === "late") classes.attended += 1;
        if (m.status === "late") classes.late += 1;
        if (m.status === "absent") classes.absent += 1;
      }
    }

    const w: StudentSignals["work"] = { due: 0, handedIn: 0, missingThisWeek: [], stillMissing: [], sentBack: [] };
    for (const a of assignments) {
      const status = subBy.get(`${a.id}:${userId}`) ?? null;
      // Parsed, not string-compared: Postgres writes "+00:00", JavaScript "Z".
      const inWindow = Date.parse(a.due_at) >= Date.parse(window.sinceIso);
      const handedIn = !!status && HANDED_IN.has(status);
      if (status === "needs_changes") w.sentBack.push({ title: a.title });
      if (inWindow) {
        w.due += 1;
        if (handedIn) w.handedIn += 1;
        else w.missingThisWeek.push({ title: a.title, dueAt: a.due_at });
      } else if (!handedIn) {
        w.stillMissing.push({ title: a.title, dueAt: a.due_at });
      }
    }

    const mine = notes.filter((n) => n.user_id === userId);
    const lastSent = mine.filter((n) => n.status === "sent").sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
    const thisWeek = mine.find((n) => n.week_start === window.weekStart) ?? null;
    const link = (links.data ?? []).find((l) => l.user_id === userId) ?? null;

    return {
      userId,
      name: person.name,
      isGuest: person.isGuest,
      classes,
      work: w,
      quizzes: quizzes.get(userId) ?? { passed: 0, notPassed: [] },
      lastSeenDays: daysSince(person.lastSeenAt, now),
      fee: fees.get(userId) ?? { state: "none" },
      lastNoteDays: daysSince(lastSent?.updated_at, now),
      saved: thisWeek ? { status: thisWeek.status, channel: thisWeek.channel, body: thisWeek.body, updatedAt: thisWeek.updated_at } : null,
      link: link ? { url: linkUrl(link.id, link.token_hash), createdAt: link.created_at, lastOpenedAt: link.last_opened_at } : null,
    };
  });

  const students = rankStudents(signals, formatMoney);
  return {
    available: true,
    window,
    nextClass: nextClass.data ? { title: nextClass.data.title, startsAt: nextClass.data.starts_at } : null,
    students,
    measure: {
      families: students.length,
      heardFrom14: students.filter((s) => s.lastNoteDays !== null && s.lastNoteDays < 14).length,
      sentThisWeek: students.filter((s) => s.saved?.status === "sent").length,
    },
  };
}

function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** The link's URL, or null when the server's key no longer makes the stored hash. */
function linkUrl(id: string, storedHash: string): string | null {
  try {
    const token = familyToken(id);
    return hashToken(token) === storedHash ? familyUrl(token) : null;
  } catch {
    return null;
  }
}

async function profilesFor(supabase: Supabase, ids: string[]) {
  type Row = { id: string; display_name: string; last_seen_at: string | null; is_guest?: boolean };
  let { data, error } = await supabase.from("profiles").select("id, display_name, last_seen_at, is_guest").in("id", ids).returns<Row[]>();
  if (error?.code === "42703") {
    ({ data } = await supabase.from("profiles").select("id, display_name, last_seen_at").in("id", ids).returns<Row[]>());
  }
  return new Map((data ?? []).map((p) => [p.id, { name: p.display_name, isGuest: p.is_guest === true, lastSeenAt: p.last_seen_at }]));
}

/** Quizzes passed this week, and quizzes tried this week but never passed (with titles). */
async function quizFacts(supabase: Supabase, portalId: string, sinceIso: string) {
  const out = new Map<string, StudentSignals["quizzes"]>();
  const { data: attempts, error } = await supabase
    .from("course_quiz_attempts")
    .select("user_id, quiz_id, passed")
    .eq("portal_id", portalId)
    .gte("created_at", sinceIso)
    .returns<{ user_id: string; quiz_id: string; passed: boolean }[]>();
  if (error || !attempts?.length) return out;

  const quizIds = [...new Set(attempts.map((a) => a.quiz_id))];
  const [{ data: everPassed }, { data: quizzes }] = await Promise.all([
    supabase
      .from("course_quiz_attempts")
      .select("user_id, quiz_id")
      .eq("portal_id", portalId)
      .eq("passed", true)
      .in("quiz_id", quizIds)
      .returns<{ user_id: string; quiz_id: string }[]>(),
    supabase.from("course_quizzes").select("id, title").in("id", quizIds).returns<{ id: string; title: string }[]>(),
  ]);
  const passedEver = new Set((everPassed ?? []).map((p) => `${p.user_id}:${p.quiz_id}`));
  const title = new Map((quizzes ?? []).map((q) => [q.id, q.title]));

  for (const userId of new Set(attempts.map((a) => a.user_id))) {
    const mine = attempts.filter((a) => a.user_id === userId);
    const passed = new Set(mine.filter((a) => a.passed).map((a) => a.quiz_id)).size;
    const notPassed = [...new Set(mine.map((a) => a.quiz_id))]
      .filter((q) => !passedEver.has(`${userId}:${q}`))
      .map((q) => ({ title: title.get(q) ?? "latest" }));
    out.set(userId, { passed, notPassed });
  }
  return out;
}

/** This period's fee state per student, from the same board the fees page uses. */
async function feeFacts(portalId: string, timeZone: string | null): Promise<Map<string, FeeFact>> {
  const out = new Map<string, FeeFact>();
  const plan = await getFeePlan(portalId);
  if (!plan) return out;
  const board = await getFeeBoard(portalId, plan.cycle === "once" ? "once" : currentPeriod(timeZone), timeZone);
  for (const row of board.rows) {
    if (!row.due) {
      out.set(row.userId, { state: "unbilled", label: "", leftMinor: 0, currency: plan.currency, dueOn: "" });
      continue;
    }
    out.set(row.userId, {
      state: row.state === "unbilled" ? "unbilled" : row.state,
      label: row.due.label,
      leftMinor: Math.max(0, row.due.amountMinor - row.confirmedMinor),
      currency: row.due.currency,
      dueOn: row.due.dueOn,
    });
  }
  return out;
}

/** The student's newest sent note from the last 14 days, for their overview. */
export async function getMyLatestNote(
  portalId: string,
  userId: string,
  now: number = Date.now()
): Promise<{ body: string; sentAt: string; weekStart: string } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weekly_notes")
    .select("body, updated_at, week_start")
    .eq("portal_id", portalId)
    .eq("user_id", userId)
    .eq("status", "sent")
    .order("week_start", { ascending: false })
    .limit(1)
    .maybeSingle<{ body: string; updated_at: string; week_start: string }>();
  if (error || !data) return null;
  if ((daysSince(data.updated_at, now) ?? 99) > 14) return null;
  return { body: data.body, sentAt: data.updated_at, weekStart: data.week_start };
}

/**
 * The two numbers the overview needs to recommend the weekly round: how many
 * students there are, and how many notes went home this week (null while
 * migration 0032 is unapplied).
 */
export async function weekFacts(
  portalId: string,
  timeZone: string | null,
  now: number = Date.now()
): Promise<{ students: number; notesSent: number | null; weekStart: string }> {
  const supabase = await createClient();
  const { weekStart } = weekWindow(timeZone, now);
  const [students, notes] = await Promise.all([
    supabase
      .from("portal_members")
      .select("user_id", { count: "exact", head: true })
      .eq("portal_id", portalId)
      .eq("status", "active")
      .eq("role", "student"),
    supabase
      .from("weekly_notes")
      .select("id", { count: "exact", head: true })
      .eq("portal_id", portalId)
      .eq("week_start", weekStart)
      .eq("status", "sent"),
  ]);
  return { students: students.count ?? 0, notesSent: notes.error ? null : (notes.count ?? 0), weekStart };
}
