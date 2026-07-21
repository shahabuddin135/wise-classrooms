import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicAssetUrl } from "@/lib/storage-url";

export type RosterStudent = {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  isActive: boolean;
};

export type StudentRoster = {
  students: RosterStudent[];
  total: number;
  activeCount: number;
};

const EMPTY: StudentRoster = { students: [], total: 0, activeCount: 0 };
const ACTIVE_WINDOW_MS = 5 * 60_000; // "active now" = seen in the last 5 minutes

/**
 * Total active member count for a portal — safe to show to anyone (a bare
 * number, no profiles). Uses the admin client since RLS hides the member table
 * from non-members. Never throws.
 */
export async function getPortalMemberCount(portalId: string): Promise<number> {
  try {
    const admin = createAdminClient();
    const { count } = await admin
      .from("portal_members")
      .select("*", { count: "exact", head: true })
      .eq("portal_id", portalId)
      .eq("status", "active");
    return count ?? 0;
  } catch {
    return 0;
  }
}

/**
 * Active students of a portal with presence, for the teacher/admin roster.
 * RLS-scoped (co-members are visible to members); the caller should already be
 * an admin/owner. Degrades gracefully if presence (migration 0013) isn't applied
 * yet — the roster still lists students, just with no one marked active.
 */
export async function getPortalStudents(portalId: string): Promise<StudentRoster> {
  try {
    const supabase = await createClient();
    const { data: members } = await supabase
      .from("portal_members")
      .select("user_id")
      .eq("portal_id", portalId)
      .eq("role", "student")
      .eq("status", "active")
      .returns<{ user_id: string }[]>();
    if (!members?.length) return EMPTY;

    const ids = members.map((m) => m.user_id);

    type Profile = { id: string; display_name: string; avatar_url: string | null; last_seen_at: string | null };
    const full = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, last_seen_at")
      .in("id", ids);
    let profiles: Profile[];
    if (full.error) {
      // Pre-presence fallback (no last_seen_at column yet).
      const basic = await supabase.from("profiles").select("id, display_name, avatar_url").in("id", ids);
      profiles = (basic.data ?? []).map((p) => ({ ...(p as Omit<Profile, "last_seen_at">), last_seen_at: null }));
    } else {
      profiles = (full.data ?? []) as Profile[];
    }

    const cutoff = Date.now() - ACTIVE_WINDOW_MS;
    const byId = new Map(profiles.map((p) => [p.id, p]));
    const students: RosterStudent[] = ids
      .map((id) => {
        const p = byId.get(id);
        const seen = p?.last_seen_at ? Date.parse(p.last_seen_at) : NaN;
        return {
          userId: id,
          displayName: p?.display_name ?? "Student",
          avatarUrl: p?.avatar_url ? publicAssetUrl(p.avatar_url) : null,
          isActive: Number.isFinite(seen) && seen > cutoff,
        };
      })
      .sort(
        (a, b) => Number(b.isActive) - Number(a.isActive) || a.displayName.localeCompare(b.displayName)
      );

    return {
      students,
      total: students.length,
      activeCount: students.filter((s) => s.isActive).length,
    };
  } catch {
    return EMPTY;
  }
}
