import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type Announcement = Database["public"]["Tables"]["announcements"]["Row"];
export type Resource = Database["public"]["Tables"]["resources"]["Row"];
export type MediaItem = Database["public"]["Tables"]["media_items"]["Row"];

/**
 * All content reads rely on RLS for visibility: members/viewers receive only
 * published rows; admins receive drafts + archived too. No app-level filtering
 * duplicates that gate.
 */
export async function listAnnouncements(portalId: string): Promise<Announcement[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("announcements")
    .select("*")
    .eq("portal_id", portalId)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<Announcement[]>();
  return data ?? [];
}

export async function listResources(portalId: string): Promise<Resource[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("resources")
    .select("*")
    .eq("portal_id", portalId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true })
    .returns<Resource[]>();
  return data ?? [];
}

export async function listMedia(portalId: string): Promise<MediaItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("media_items")
    .select("*")
    .eq("portal_id", portalId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true })
    .returns<MediaItem[]>();
  return data ?? [];
}
