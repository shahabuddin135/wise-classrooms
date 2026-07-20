import { createAdminClient } from "@/lib/supabase/admin";
import { publicAssetUrl } from "@/lib/storage-url";
import type { MemberRole } from "@/lib/supabase/database.types";

export type PokeTeacher = {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  pokes: number;
};

/**
 * Teachers (active owner/admin) of a portal with their poke totals, most-poked
 * first. Uses the admin client for the aggregate — poke counts aren't sensitive,
 * and the caller has already been RLS-gated to this portal before we're called.
 */
export async function getPortalPokeBoard(portalId: string): Promise<PokeTeacher[]> {
  try {
    return await loadPokeBoard(portalId);
  } catch {
    // Never let the (fun, non-critical) poke board break the class page —
    // e.g. before migration 0013 is applied.
    return [];
  }
}

async function loadPokeBoard(portalId: string): Promise<PokeTeacher[]> {
  const admin = createAdminClient();
  const { data: teachers } = await admin
    .from("portal_members")
    .select("user_id, role")
    .eq("portal_id", portalId)
    .eq("status", "active")
    .in("role", ["owner", "admin"])
    .returns<{ user_id: string; role: MemberRole }[]>();
  if (!teachers?.length) return [];

  const ids = teachers.map((t) => t.user_id);
  const [{ data: profiles }, { data: counts }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", ids)
      .returns<{ id: string; display_name: string; avatar_url: string | null }[]>(),
    admin.rpc("portal_poke_counts", { p_portal: portalId }),
  ]);

  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));
  const pokeById = new Map((counts ?? []).map((c) => [c.teacher_id, Number(c.pokes)]));

  return teachers
    .map((t) => {
      const prof = profileById.get(t.user_id);
      return {
        userId: t.user_id,
        displayName: prof?.display_name ?? "Teacher",
        avatarUrl: prof?.avatar_url ? publicAssetUrl(prof.avatar_url) : null,
        pokes: pokeById.get(t.user_id) ?? 0,
      };
    })
    .sort((a, b) => b.pokes - a.pokes || a.displayName.localeCompare(b.displayName));
}
