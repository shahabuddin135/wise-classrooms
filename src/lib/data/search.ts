import "server-only";
import { createClient } from "@/lib/supabase/server";

export type SearchKind = "class" | "assignment" | "announcement" | "resource" | "media" | "module" | "lesson";

export type SearchResult = {
  kind: SearchKind;
  id: string;
  title: string;
  /** Plain text with ⟦ ⟧ around matched words; the client renders them as <mark>. */
  snippet: string;
  href: string;
  classTitle: string | null;
  startsAt: string | null;
};

type Row = {
  kind: SearchKind;
  source_id: string;
  class_session_id: string | null;
  title: string;
  snippet: string | null;
  url_path: string;
  starts_at: string | null;
};

const MAX_QUERY = 100;

/**
 * Search one classroom as the signed-in user.
 *
 * Uses search_portal() (migration 0024) — SECURITY INVOKER, so RLS decides what
 * each person may find. Until that migration is applied it falls back to title
 * matches on the source tables, which carry the same RLS, so search works (less
 * cleverly) either way and never shows more than the pages themselves would.
 */
export async function searchPortal(portalId: string, slug: string, rawQuery: string, limit = 20): Promise<SearchResult[]> {
  const query = rawQuery.trim().slice(0, MAX_QUERY);
  if (!query) return [];
  const supabase = await createClient();

  let rows: Row[];
  const { data, error } = await supabase.rpc("search_portal", { p_portal: portalId, p_query: query, p_limit: limit });
  if (!error) {
    rows = data ?? [];
  } else if (error.code === "PGRST202" || error.code === "42883" || /search_portal/.test(error.message ?? "")) {
    rows = await fallbackSearch(supabase, portalId, query, limit);
  } else {
    throw new Error("search failed");
  }

  // Name each result's class, through RLS like everything else.
  const classIds = Array.from(new Set(rows.map((r) => r.class_session_id).filter((x): x is string => !!x)));
  const classTitles = new Map<string, string>();
  if (classIds.length) {
    const { data: classes } = await supabase.from("class_sessions").select("id, title").eq("portal_id", portalId).in("id", classIds);
    for (const c of (classes ?? []) as { id: string; title: string }[]) classTitles.set(c.id, c.title);
  }

  return rows.map((r) => ({
    kind: r.kind,
    id: r.source_id,
    title: r.title,
    snippet: r.snippet ?? "",
    href: `/p/${slug}/${r.url_path}`,
    classTitle: r.kind === "class" ? null : r.class_session_id ? classTitles.get(r.class_session_id) ?? null : null,
    startsAt: r.starts_at,
  }));
}

type Client = Awaited<ReturnType<typeof createClient>>;

/** Title-only matching on the source tables, for databases without 0024. */
async function fallbackSearch(supabase: Client, portalId: string, query: string, limit: number): Promise<Row[]> {
  // PostgREST's ilike takes a pattern: escape the wildcards a user might type.
  const pattern = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const per = Math.max(3, Math.ceil(limit / 3));
  const [classes, assignments, announcements, resources, media] = await Promise.all([
    supabase.from("class_sessions").select("id, title, topic, starts_at").eq("portal_id", portalId).ilike("title", pattern).limit(per),
    supabase.from("assignments").select("id, title, summary, due_at, class_session_id").eq("portal_id", portalId).ilike("title", pattern).limit(per),
    supabase.from("announcements").select("id, title, body").eq("portal_id", portalId).ilike("title", pattern).limit(per),
    supabase.from("resources").select("id, title, description, class_session_id").eq("portal_id", portalId).ilike("title", pattern).limit(per),
    supabase.from("media_items").select("id, title, caption, class_session_id").eq("portal_id", portalId).ilike("title", pattern).limit(per),
  ]);
  type R = Record<string, string | null>;
  const out: Row[] = [
    ...((classes.data ?? []) as R[]).map((c) => ({ kind: "class" as const, source_id: c.id!, class_session_id: c.id ?? null, title: c.title!, snippet: c.topic ?? "", url_path: `classes/${c.id}`, starts_at: c.starts_at ?? null })),
    ...((assignments.data ?? []) as R[]).map((a) => ({ kind: "assignment" as const, source_id: a.id!, class_session_id: a.class_session_id ?? null, title: a.title!, snippet: a.summary ?? "", url_path: `a/${a.id}`, starts_at: a.due_at ?? null })),
    ...((announcements.data ?? []) as R[]).map((a) => ({ kind: "announcement" as const, source_id: a.id!, class_session_id: null, title: a.title!, snippet: (a.body ?? "").slice(0, 160), url_path: "announcements", starts_at: null })),
    ...((resources.data ?? []) as R[]).map((r) => ({ kind: "resource" as const, source_id: r.id!, class_session_id: r.class_session_id ?? null, title: r.title!, snippet: r.description ?? "", url_path: "resources", starts_at: null })),
    ...((media.data ?? []) as R[]).map((m) => ({ kind: "media" as const, source_id: m.id!, class_session_id: m.class_session_id ?? null, title: m.title!, snippet: m.caption ?? "", url_path: "media", starts_at: null })),
  ];
  return out.slice(0, limit);
}
