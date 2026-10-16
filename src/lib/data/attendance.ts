import { createClient } from "@/lib/supabase/server";
import { publicAssetUrl } from "@/lib/storage-url";
import { renderLeaderboardName } from "@/lib/leaderboard-name";
import type { AttendanceSource, AttendanceStatus, LeaderboardNameMode, MemberRole } from "@/lib/supabase/database.types";

export type AttendanceMark = {
  userId: string;
  status: AttendanceStatus;
  source: AttendanceSource;
  note: string | null;
  markedAt: string;
};

export type RegisterRow = AttendanceMark & {
  name: string;
  avatarUrl: string | null;
  /** Null until someone decides: the roster shows them as "not marked". */
  status: AttendanceStatus;
};

export type ClassRegister = {
  /** Every active student of the classroom, marked or not. */
  rows: { userId: string; name: string; avatarUrl: string | null; mark: AttendanceMark | null }[];
  counts: Record<AttendanceStatus | "unmarked", number>;
  /** True once anybody has been marked, so "nobody came" can be told from "nobody asked". */
  taken: boolean;
};

const EMPTY_REGISTER: ClassRegister = {
  rows: [],
  counts: { present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 },
  taken: false,
};

/** Attendance needs migration 0029; until it is applied, every read is empty. */
const missingTable = (e: { code?: string } | null | undefined) =>
  e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST202" || e?.code === "42703";

/**
 * The register for one class: every student, and what was recorded for them.
 *
 * Teacher-facing, so names are in full. RLS already limits attendance rows to
 * the teacher's own classrooms; the member list is read the same way.
 */
export async function getClassRegister(portalId: string, classId: string): Promise<ClassRegister | null> {
  const supabase = await createClient();
  const [{ data: members }, marks] = await Promise.all([
    supabase
      .from("portal_members")
      .select("user_id, role")
      .eq("portal_id", portalId)
      .eq("status", "active")
      .eq("role", "student")
      .returns<{ user_id: string; role: MemberRole }[]>(),
    supabase
      .from("class_attendance")
      .select("user_id, status, source, note, marked_at")
      .eq("class_session_id", classId)
      .returns<{ user_id: string; status: AttendanceStatus; source: AttendanceSource; note: string | null; marked_at: string }[]>(),
  ]);
  // Null means "attendance isn't installed yet" (migration 0029), which the
  // page says out loud rather than showing an empty register.
  if (missingTable(marks.error)) return null;
  if (!members?.length) return EMPTY_REGISTER;

  const byUser = new Map(
    (marks.data ?? []).map((m) => [
      m.user_id,
      { userId: m.user_id, status: m.status, source: m.source, note: m.note, markedAt: m.marked_at } satisfies AttendanceMark,
    ])
  );
  const ids = members.map((m) => m.user_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", ids)
    .returns<{ id: string; display_name: string; avatar_url: string | null }[]>();
  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));

  const counts = { present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 };
  const rows = ids
    .map((id) => {
      const mark = byUser.get(id) ?? null;
      counts[mark?.status ?? "unmarked"] += 1;
      return {
        userId: id,
        name: profileById.get(id)?.display_name ?? "Student",
        avatarUrl: profileById.get(id)?.avatar_url ? publicAssetUrl(profileById.get(id)!.avatar_url!) : null,
        mark,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return { rows, counts, taken: byUser.size > 0 };
}

export type MyAttendance = {
  byClass: Map<string, AttendanceMark>;
  present: number;
  late: number;
  absent: number;
  /** Classes where a register was taken and this student was on it. */
  counted: number;
  /** Classes attended in a row, most recent first. Excused classes are skipped. */
  streak: number;
};

const EMPTY_MINE: MyAttendance = { byClass: new Map(), present: 0, late: 0, absent: 0, counted: 0, streak: 0 };

/**
 * One student's own attendance across the classroom, newest class first.
 *
 * `classOrder` is the classes oldest-to-newest (the schedule's own order), so
 * the streak counts back from the most recent class that was actually marked
 * — a class nobody took a register for neither helps nor breaks it.
 */
export async function getMyAttendance(portalId: string, classOrder: string[]): Promise<MyAttendance> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("class_attendance")
    .select("class_session_id, user_id, status, source, note, marked_at")
    .eq("portal_id", portalId)
    .returns<
      { class_session_id: string; user_id: string; status: AttendanceStatus; source: AttendanceSource; note: string | null; marked_at: string }[]
    >();
  if (error || !data) return EMPTY_MINE;

  const byClass = new Map<string, AttendanceMark>(
    data.map((r) => [
      r.class_session_id,
      { userId: r.user_id, status: r.status, source: r.source, note: r.note, markedAt: r.marked_at },
    ])
  );

  let present = 0;
  let late = 0;
  let absent = 0;
  for (const mark of byClass.values()) {
    if (mark.status === "present") present += 1;
    else if (mark.status === "late") late += 1;
    else if (mark.status === "absent") absent += 1;
  }

  return { byClass, present, late, absent, counted: present + late + absent, streak: attendanceStreak(byClass, classOrder) };
}

/**
 * Classes attended in a row, counting back from the most recent one.
 *
 * A class with no record is skipped rather than counted against anyone: the
 * teacher may simply not have taken the register that day, and a streak that
 * breaks on the teacher's paperwork would be worth nothing. Being excused is
 * skipped for the same reason. Only an absence breaks it.
 */
export function attendanceStreak(byClass: Map<string, AttendanceMark>, classOrder: string[]): number {
  let streak = 0;
  for (let i = classOrder.length - 1; i >= 0; i--) {
    const mark = byClass.get(classOrder[i]!);
    if (!mark || mark.status === "excused") continue;
    if (mark.status === "absent") break;
    streak += 1;
  }
  return streak;
}

export type AttendanceRate = { userId: string; name: string; present: number; late: number; absent: number; rate: number };

/**
 * How often each student turns up, for the teacher's roster and for the weekly
 * triage. Students are named by the classroom's privacy mode (D15).
 */
export async function getAttendanceRates(portalId: string, nameMode: LeaderboardNameMode): Promise<AttendanceRate[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("class_attendance")
    .select("user_id, status")
    .eq("portal_id", portalId)
    .returns<{ user_id: string; status: AttendanceStatus }[]>();
  if (error || !data?.length) return [];

  const tally = new Map<string, { present: number; late: number; absent: number }>();
  for (const r of data) {
    const t = tally.get(r.user_id) ?? { present: 0, late: 0, absent: 0 };
    if (r.status === "present") t.present += 1;
    else if (r.status === "late") t.late += 1;
    else if (r.status === "absent") t.absent += 1;
    tally.set(r.user_id, t);
  }

  // Names from profiles; the leaderboard nickname is per classroom, so it is on
  // the membership (profiles has no such column, and asking for one there
  // failed the read and named everyone "Student").
  const ids = [...tally.keys()];
  const [{ data: profiles }, { data: members }] = await Promise.all([
    supabase.from("profiles").select("id, display_name").in("id", ids).returns<{ id: string; display_name: string }[]>(),
    supabase
      .from("portal_members")
      .select("user_id, nickname")
      .eq("portal_id", portalId)
      .in("user_id", ids)
      .returns<{ user_id: string; nickname: string | null }[]>(),
  ]);
  const nickname = new Map((members ?? []).map((m) => [m.user_id, m.nickname]));
  const byId = new Map((profiles ?? []).map((p) => [p.id, { ...p, nickname: nickname.get(p.id) ?? null }]));

  return [...tally.entries()]
    .map(([userId, t]) => {
      const counted = t.present + t.late + t.absent;
      const p = byId.get(userId);
      return {
        userId,
        name: p ? renderLeaderboardName(nameMode, p.display_name, p.nickname) : "Student",
        ...t,
        rate: counted === 0 ? 0 : Math.round(((t.present + t.late) / counted) * 100),
      };
    })
    .sort((a, b) => a.rate - b.rate || a.name.localeCompare(b.name));
}
