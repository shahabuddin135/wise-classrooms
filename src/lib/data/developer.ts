import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MemberRole } from "@/lib/supabase/database.types";

type Admin = ReturnType<typeof createAdminClient>;

export type DeveloperStats = {
  totalUsers: number;
  activePortals: number;
  deletedPortals: number;
  teacherSeats: number;
  studentSeats: number;
  totalAssignments: number;
  publishedAssignments: number;
  totalSubmissions: number;
  approvedSubmissions: number;
  totalPokes: number;
  signups24h: number;
  signups7d: number;
};

export type LiveActiveCounts = {
  activeTotal: number;
  activeTeachers: number;
  activeStudents: number;
  since: string; // ISO cutoff used
};

const PRESENCE_WINDOW_MS = 5 * 60_000; // "active now" = seen in the last 5 minutes

/** Global platform stats for the developer dashboard (admin client, no RLS). */
export async function getDeveloperStats(): Promise<DeveloperStats> {
  const admin = createAdminClient();
  const now = Date.now();
  const iso = (ms: number) => new Date(now - ms).toISOString();

  const count = async (build: (a: Admin) => PromiseLike<{ count: number | null }>) =>
    (await build(admin)).count ?? 0;

  const [
    totalUsers,
    activePortals,
    deletedPortals,
    teacherSeats,
    studentSeats,
    totalAssignments,
    publishedAssignments,
    totalSubmissions,
    approvedSubmissions,
    totalPokes,
    signups24h,
    signups7d,
  ] = await Promise.all([
    count((a) => a.from("profiles").select("*", { count: "exact", head: true })),
    count((a) => a.from("portals").select("*", { count: "exact", head: true }).is("deleted_at", null)),
    count((a) => a.from("portals").select("*", { count: "exact", head: true }).not("deleted_at", "is", null)),
    count((a) =>
      a.from("portal_members").select("*", { count: "exact", head: true }).eq("status", "active").in("role", ["owner", "admin"])
    ),
    count((a) =>
      a.from("portal_members").select("*", { count: "exact", head: true }).eq("status", "active").eq("role", "student")
    ),
    count((a) => a.from("assignments").select("*", { count: "exact", head: true })),
    count((a) => a.from("assignments").select("*", { count: "exact", head: true }).eq("status", "published")),
    count((a) => a.from("submissions").select("*", { count: "exact", head: true })),
    count((a) => a.from("submissions").select("*", { count: "exact", head: true }).eq("status", "approved")),
    count((a) => a.from("teacher_pokes").select("*", { count: "exact", head: true })),
    count((a) => a.from("profiles").select("*", { count: "exact", head: true }).gt("created_at", iso(24 * 60 * 60_000))),
    count((a) => a.from("profiles").select("*", { count: "exact", head: true }).gt("created_at", iso(7 * 24 * 60 * 60_000))),
  ]);

  return {
    totalUsers,
    activePortals,
    deletedPortals,
    teacherSeats,
    studentSeats,
    totalAssignments,
    publishedAssignments,
    totalSubmissions,
    approvedSubmissions,
    totalPokes,
    signups24h,
    signups7d,
  };
}

/** Users seen in the last 5 minutes, split into teachers (own/admin any portal)
 *  and students. A user who is both is counted in both. */
export async function getLiveActiveCounts(): Promise<LiveActiveCounts> {
  const admin = createAdminClient();
  const since = new Date(Date.now() - PRESENCE_WINDOW_MS).toISOString();

  const { data: activeProfiles } = await admin
    .from("profiles")
    .select("id")
    .gt("last_seen_at", since)
    .returns<{ id: string }[]>();

  const ids = (activeProfiles ?? []).map((p) => p.id);
  if (ids.length === 0) return { activeTotal: 0, activeTeachers: 0, activeStudents: 0, since };

  const { data: mems } = await admin
    .from("portal_members")
    .select("user_id, role")
    .eq("status", "active")
    .in("user_id", ids)
    .returns<{ user_id: string; role: MemberRole }[]>();

  const teachers = new Set<string>();
  const students = new Set<string>();
  for (const m of mems ?? []) {
    if (m.role === "owner" || m.role === "admin") teachers.add(m.user_id);
    else if (m.role === "student") students.add(m.user_id);
  }

  return { activeTotal: ids.length, activeTeachers: teachers.size, activeStudents: students.size, since };
}
