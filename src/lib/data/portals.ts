import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth/permissions";
import { isSuperAdmin } from "@/lib/auth/superadmin";
import type { MemberRole, MemberStatus } from "@/lib/supabase/database.types";

/** Safe portal columns for display — never includes join_code_hash. */
const PORTAL_COLUMNS =
  "id, owner_id, name, slug, description, icon, icon_path, cover_path, accent, visibility, join_mode, leaderboard_visibility, leaderboard_name_mode, deleted_at, created_at, updated_at";

export type PortalPublic = {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  icon_path: string | null;
  cover_path: string | null;
  accent: string | null;
  visibility: "public" | "unlisted" | "private";
  join_mode: "open" | "code" | "invite" | "disabled";
  leaderboard_visibility: "everyone" | "members" | "hidden";
  leaderboard_name_mode: "full" | "first_initial" | "nickname";
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type MembershipState =
  | { kind: "none" }
  | { kind: "member"; role: MemberRole; status: MemberStatus };

export type PortalView = {
  portal: PortalPublic;
  membership: MembershipState;
  isAdmin: boolean;
  isOwner: boolean;
  /** A superadmin (developer) viewing a class they're not a member of — read-only
   *  "ghost" access that never creates a membership or appears in the class. */
  isGhost: boolean;
};

/**
 * Get a portal by slug, gated by RLS (returns null when the caller may not see
 * it — private non-members, or deleted for non-owners). Never fetches private
 * data before access is verified (D12): RLS is the gate.
 *
 * Request-cached: generateMetadata and the page both resolve the portal, and
 * both should share one lookup rather than repeating it.
 */
export const getPortalBySlug = cache(async (slug: string): Promise<PortalView | null> => {
  const supabase = await createClient();
  const user = await getUser();
  const superadmin = isSuperAdmin(user);

  let portal =
    (await supabase.from("portals").select(PORTAL_COLUMNS).eq("slug", slug).maybeSingle<PortalPublic>())
      .data ?? null;

  // Developer ghost access: if RLS hid the portal (private / not a member), a
  // superadmin can still resolve it via the admin client — even if soft-deleted.
  if (!portal && superadmin) {
    const admin = createAdminClient();
    portal =
      (await admin.from("portals").select(PORTAL_COLUMNS).eq("slug", slug).maybeSingle<PortalPublic>())
        .data ?? null;
  }
  if (!portal) return null;

  let membership: MembershipState = { kind: "none" };
  if (user) {
    const { data: m } = await supabase
      .from("portal_members")
      .select("role, status")
      .eq("portal_id", portal.id)
      .eq("user_id", user.id)
      .maybeSingle<{ role: MemberRole; status: MemberStatus }>();
    if (m) membership = { kind: "member", role: m.role, status: m.status };
  }

  const active = membership.kind === "member" && membership.status === "active";
  const role = membership.kind === "member" ? membership.role : null;
  return {
    portal,
    membership,
    isAdmin: active && (role === "admin" || role === "owner"),
    isOwner: active && role === "owner",
    isGhost: superadmin && membership.kind !== "member",
  };
});

/** Portals the current user belongs to, with their role. */
export const listMyPortals = cache(async (): Promise<
  { portal: PortalPublic; role: MemberRole }[]
> => {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();

  const { data: memberships } = await supabase
    .from("portal_members")
    .select("portal_id, role")
    .eq("user_id", user.id)
    .eq("status", "active");
  if (!memberships?.length) return [];

  const byId = new Map(memberships.map((m) => [m.portal_id, m.role]));
  const { data: portals } = await supabase
    .from("portals")
    .select(PORTAL_COLUMNS)
    .in("id", Array.from(byId.keys()))
    .is("deleted_at", null)
    .returns<PortalPublic[]>();

  return (portals ?? []).map((portal) => ({
    portal,
    role: byId.get(portal.id) as MemberRole,
  }));
});

export type PortalMember = {
  user_id: string;
  role: MemberRole;
  status: MemberStatus;
  nickname: string | null;
  joined_at: string | null;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  /** A guest account that hasn't been saved (MEMORY D46): its work could disappear. */
  is_guest: boolean;
};

/**
 * Member list for admins/owners (MEMBER-05). Never returns email addresses.
 * RLS gates the caller to co-members; display names come from profiles.
 */
export async function getPortalMembers(portalId: string): Promise<PortalMember[]> {
  const supabase = await createClient();
  const { data: members } = await supabase
    .from("portal_members")
    .select("user_id, role, status, nickname, joined_at")
    .eq("portal_id", portalId)
    .returns<
      {
        user_id: string;
        role: MemberRole;
        status: MemberStatus;
        nickname: string | null;
        joined_at: string | null;
      }[]
    >();
  if (!members?.length) return [];

  type ProfileRow = { id: string; display_name: string; username: string | null; avatar_url: string | null; is_guest?: boolean };
  const ids = members.map((m) => m.user_id);
  // is_guest arrives with migration 0030; until then, read without it.
  let { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, display_name, username, avatar_url, is_guest")
    .in("id", ids)
    .returns<ProfileRow[]>();
  if (error?.code === "42703") {
    ({ data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .in("id", ids)
      .returns<ProfileRow[]>());
  }
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

  return members.map((m) => ({
    ...m,
    display_name: byId.get(m.user_id)?.display_name ?? "Member",
    username: byId.get(m.user_id)?.username ?? null,
    avatar_url: byId.get(m.user_id)?.avatar_url ?? null,
    is_guest: byId.get(m.user_id)?.is_guest === true,
  }));
}
