import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { applyClassScope, type ClassScope } from "./class-scope";

// `ghost` = a developer viewing a class they're not a member of. RLS would hide
// a private class's content from them, so we read via the admin client and keep
// them to published rows only (what a normal viewer would see).
async function reader(ghost: boolean) {
  return ghost ? createAdminClient() : await createClient();
}

export type Announcement = Database["public"]["Tables"]["announcements"]["Row"];
export type Resource = Database["public"]["Tables"]["resources"]["Row"];
export type MediaItem = Database["public"]["Tables"]["media_items"]["Row"];

/**
 * All content reads rely on RLS for visibility: members/viewers receive only
 * published rows; admins receive drafts + archived too. No app-level filtering
 * duplicates that gate.
 */
export async function listAnnouncements(portalId: string, ghost = false): Promise<Announcement[]> {
  const supabase = await reader(ghost);
  let q = supabase.from("announcements").select("*").eq("portal_id", portalId);
  if (ghost) q = q.eq("status", "published");
  const { data } = await q
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<Announcement[]>();
  return data ?? [];
}

export async function listResources(
  portalId: string,
  ghost = false,
  scope?: ClassScope
): Promise<Resource[]> {
  const supabase = await reader(ghost);
  let q = applyClassScope(supabase.from("resources").select("*").eq("portal_id", portalId), scope);
  if (ghost) q = q.eq("status", "published");
  const { data } = await q
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true })
    .returns<Resource[]>();
  return data ?? [];
}

export async function listMedia(
  portalId: string,
  ghost = false,
  scope?: ClassScope
): Promise<MediaItem[]> {
  const supabase = await reader(ghost);
  let q = applyClassScope(supabase.from("media_items").select("*").eq("portal_id", portalId), scope);
  if (ghost) q = q.eq("status", "published");
  const { data } = await q
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true })
    .returns<MediaItem[]>();
  return data ?? [];
}
