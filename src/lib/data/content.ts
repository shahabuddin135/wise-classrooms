import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { applyClassScope, type ClassScope } from "./class-scope";
import { DEFAULT_PAGE_SIZE, pageRange, paged, type Paged } from "./paging";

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

// ---------------------------------------------------------------------------
// Paged reads for the section pages (announcements, resources, media).
// ---------------------------------------------------------------------------

export type PageOptions = {
  ghost?: boolean;
  scope?: ClassScope;
  page?: number;
  pageSize?: number;
  /** Library filter; null/undefined = every category. */
  category?: string | null;
};

export async function pageAnnouncements(portalId: string, opts: PageOptions = {}): Promise<Paged<Announcement>> {
  const { ghost = false, page = 1, pageSize = DEFAULT_PAGE_SIZE } = opts;
  const supabase = await reader(ghost);
  const [from, to] = pageRange(page, pageSize);
  let q = supabase.from("announcements").select("*", { count: "exact" }).eq("portal_id", portalId);
  if (ghost) q = q.eq("status", "published");
  const { data, count } = await q
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, to)
    .returns<Announcement[]>();
  return paged(data ?? [], count, page, pageSize);
}

export async function pageResources(portalId: string, opts: PageOptions = {}): Promise<Paged<Resource>> {
  const { ghost = false, scope, page = 1, pageSize = DEFAULT_PAGE_SIZE, category } = opts;
  const supabase = await reader(ghost);
  const [from, to] = pageRange(page, pageSize);
  let q = applyClassScope(
    supabase.from("resources").select("*", { count: "exact" }).eq("portal_id", portalId),
    scope
  );
  if (ghost) q = q.eq("status", "published");
  if (category) q = q.eq("category", category);
  const { data, count } = await q
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, to)
    .returns<Resource[]>();
  return paged(data ?? [], count, page, pageSize);
}

export async function pageMedia(portalId: string, opts: PageOptions = {}): Promise<Paged<MediaItem>> {
  const { ghost = false, scope, page = 1, pageSize = 12, category } = opts;
  const supabase = await reader(ghost);
  const [from, to] = pageRange(page, pageSize);
  let q = applyClassScope(
    supabase.from("media_items").select("*", { count: "exact" }).eq("portal_id", portalId),
    scope
  );
  if (ghost) q = q.eq("status", "published");
  if (category) q = q.eq("category", category);
  // Newest first: a term's recordings grow every week, and the latest is the
  // one students are looking for.
  const { data, count } = await q
    .order("created_at", { ascending: false })
    .range(from, to)
    .returns<MediaItem[]>();
  return paged(data ?? [], count, page, pageSize);
}

/** Distinct, non-empty categories in a library table, for filter chips. */
export async function listCategories(
  portalId: string,
  table: "resources" | "media_items",
  ghost = false
): Promise<string[]> {
  const supabase = await reader(ghost);
  let q = supabase.from(table).select("category").eq("portal_id", portalId).not("category", "is", null);
  if (ghost) q = q.eq("status", "published");
  const { data } = await q.limit(1000).returns<{ category: string | null }[]>();
  return Array.from(new Set((data ?? []).map((r) => r.category?.trim()).filter((c): c is string => !!c))).sort(
    (a, b) => a.localeCompare(b)
  );
}
