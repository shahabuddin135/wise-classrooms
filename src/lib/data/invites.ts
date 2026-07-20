import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import type { MemberRole } from "@/lib/supabase/database.types";

export type InviteRow = {
  id: string;
  role: MemberRole;
  uses: number;
  max_uses: number | null;
  expires_at: string | null;
  created_at: string;
  url: string;
};

/** Active invite links for a portal (admin-gated by RLS). */
export async function listInvites(portalId: string): Promise<InviteRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("portal_invites")
    .select("id, token, role, uses, max_uses, expires_at, created_at")
    .eq("portal_id", portalId)
    .order("created_at", { ascending: false })
    .returns<
      {
        id: string;
        token: string;
        role: MemberRole;
        uses: number;
        max_uses: number | null;
        expires_at: string | null;
        created_at: string;
      }[]
    >();
  return (data ?? []).map((r) => ({
    id: r.id,
    role: r.role,
    uses: r.uses,
    max_uses: r.max_uses,
    expires_at: r.expires_at,
    created_at: r.created_at,
    url: `${publicEnv.siteUrl}/invite/${r.token}`,
  }));
}

export type InviteInfo = {
  portalName: string;
  portalSlug: string;
  role: MemberRole;
  valid: boolean;
};

/** Public-safe info for the invite accept screen. */
export async function getInviteInfo(token: string): Promise<InviteInfo | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("invite_info", { p_token: token });
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return null;
  return {
    portalName: row.portal_name,
    portalSlug: row.portal_slug,
    role: row.invite_role,
    valid: row.valid,
  };
}
