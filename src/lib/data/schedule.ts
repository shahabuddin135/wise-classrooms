import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { DEFAULT_JOIN_LEAD_MINUTES, type ClassSessionView } from "@/lib/class-schedule";
import { describeRule, parseRule } from "@/lib/schedule/recurrence";
import { listAssignments } from "./assignments";
import { listMedia, listResources } from "./content";
import { publicAssetUrl } from "@/lib/storage-url";
import { parseEmbed } from "@/lib/media-embed";

export type ClassSession = Database["public"]["Tables"]["class_sessions"]["Row"];

/** Per-portal class settings that the countdown and join button depend on. */
export type ClassSettings = {
  defaultMeetUrl: string | null;
  joinLeadMinutes: number;
  timezone: string | null;
};

// Same ghost rule as the rest of the content layer: a developer viewing a class
// they're not in reads through the admin client but only sees published rows.
async function reader(ghost: boolean) {
  return ghost ? createAdminClient() : await createClient();
}

/**
 * Every class in the portal, oldest first. RLS decides what the caller sees:
 * teachers get unpublished drafts too, everyone else gets published only.
 *
 * The whole schedule is returned in one query rather than paginated — a term is
 * tens of rows, and the calendar, roadmap, and countdown all read the same list,
 * so one round trip beats three.
 */
export const listClassSessions = cache(async (portalId: string, ghost = false): Promise<ClassSession[]> => {
  const supabase = await reader(ghost);
  let q = supabase.from("class_sessions").select("*").eq("portal_id", portalId);
  if (ghost) q = q.eq("is_published", true);
  const { data } = await q
    .order("starts_at", { ascending: true })
    .order("position", { ascending: true })
    .limit(500)
    .returns<ClassSession[]>();
  return data ?? [];
});

/** Portal-level class defaults (meeting link, how early Join unlocks, timezone). */
export const getClassSettings = cache(async (portalId: string, ghost = false): Promise<ClassSettings> => {
  const supabase = await reader(ghost);
  const { data } = await supabase
    .from("portals")
    .select("default_meet_url, class_join_lead_minutes, class_timezone")
    .eq("id", portalId)
    .maybeSingle<{
      default_meet_url: string | null;
      class_join_lead_minutes: number | null;
      class_timezone: string | null;
    }>();
  return {
    defaultMeetUrl: data?.default_meet_url ?? null,
    joinLeadMinutes: data?.class_join_lead_minutes ?? DEFAULT_JOIN_LEAD_MINUTES,
    timezone: data?.class_timezone ?? null,
  };
});

/** Sessions + settings in one shot — what every class surface needs. */
export async function getSchedule(
  portalId: string,
  ghost = false
): Promise<{ sessions: ClassSession[]; settings: ClassSettings }> {
  const [sessions, settings] = await Promise.all([
    listClassSessions(portalId, ghost),
    getClassSettings(portalId, ghost),
  ]);
  return { sessions, settings };
}

/**
 * Resolve the link a student should actually click: the session's own link when
 * it has one, otherwise the portal's recurring meeting link.
 */
export function effectiveMeetUrl(session: ClassSession, settings: ClassSettings): string | null {
  const own = session.meet_url?.trim();
  if (own) return own;
  const fallback = settings.defaultMeetUrl?.trim();
  return fallback || null;
}

/**
 * Narrow DB rows to the serializable shape the client components render, with
 * the meeting link already resolved so no component reimplements the fallback.
 */
export function toSessionViews(
  sessions: ClassSession[],
  settings: ClassSettings
): ClassSessionView[] {
  return sessions.map((s) => ({
    id: s.id,
    title: s.title,
    topic: s.topic,
    starts_at: s.starts_at,
    duration_minutes: s.duration_minutes,
    status: s.status,
    status_reason: s.status_reason,
    moved_from: s.moved_from,
    is_published: s.is_published,
    meet_url: s.meet_url,
    resolvedMeetUrl: effectiveMeetUrl(s, settings),
    // Absent until migration 0023 is applied.
    series_id: s.series_id ?? null,
    detached: s.detached ?? false,
  }));
}

export type ClassSeriesRow = Database["public"]["Tables"]["class_series"]["Row"];
export type ClassSeriesView = ClassSeriesRow & { summary: string; classCount: number };

/**
 * A portal's recurring series, with a readable summary. Returns [] before
 * migration 0023 exists, so the classes page keeps working either way.
 */
export const listClassSeries = cache(async (portalId: string): Promise<ClassSeriesView[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("class_series")
    .select("*")
    .eq("portal_id", portalId)
    .order("created_at", { ascending: true })
    .returns<ClassSeriesRow[]>();
  if (error || !data?.length) return [];
  const { data: counts } = await supabase
    .from("class_sessions")
    .select("series_id")
    .eq("portal_id", portalId)
    .not("series_id", "is", null)
    .returns<{ series_id: string }[]>();
  const byId = new Map<string, number>();
  for (const c of counts ?? []) byId.set(c.series_id, (byId.get(c.series_id) ?? 0) + 1);
  return data.map((row) => {
    const rule = parseRule(row.rrule);
    const time = row.start_time.slice(0, 5);
    return {
      ...row,
      start_time: time,
      summary: rule.ok ? describeRule(rule.value, time) : row.rrule,
      classCount: byId.get(row.id) ?? 0,
    };
  });
});

/**
 * One class and everything attached to it (BE-P8-03) — what a class page reads.
 *
 * Returns null when the class doesn't exist *in this portal*: the portal_id
 * filter means a class id lifted from another portal resolves to nothing rather
 * than to that portal's class. RLS already hides unpublished classes from
 * students; this adds the cross-portal guarantee at the query level too.
 *
 * The three lists reuse the portal-wide queries with a class scope, so a class
 * page renders the exact same row shapes as the portal page does.
 */
export const getClassWithContent = cache(async (portalId: string, classId: string, ghost = false) => {
  const supabase = await reader(ghost);
  let q = supabase
    .from("class_sessions")
    .select("*")
    .eq("portal_id", portalId)
    .eq("id", classId);
  if (ghost) q = q.eq("is_published", true);
  const { data: session } = await q.maybeSingle<ClassSession>();
  if (!session) return null;

  const [settings, assignments, resources, media] = await Promise.all([
    getClassSettings(portalId, ghost),
    listAssignments(portalId, ghost, classId),
    listResources(portalId, ghost, classId),
    listMedia(portalId, ghost, classId),
  ]);

  return {
    session,
    view: toSessionViews([session], settings)[0]!,
    settings,
    assignments,
    resources,
    media,
  };
});

export type ClassContentItem = { kind: "assignment" | "media" | "resource"; title: string };

/** What a class card shows about what is inside the class. */
export type ClassContents = {
  assignments: number;
  resources: number;
  media: number;
  /** The newest few things in the class, work first. */
  items: ClassContentItem[];
  /** A picture for the card: the poster of the class's newest recording that has one. */
  cover: string | null;
};

const PREVIEW_ITEMS = 3;

/**
 * What is attached to each class, for the class cards: counts, the first few
 * titles, and a cover picture.
 *
 * Reads a few narrow columns of every attached row and groups in memory: a
 * classroom has tens of classes and a few hundred items, well within one small
 * round trip per table, and PostgREST has no GROUP BY. RLS decides what is
 * counted, so a student's card never mentions a teacher's draft.
 */
export async function classContents(portalId: string, ghost = false): Promise<Map<string, ClassContents>> {
  const supabase = await reader(ghost);
  type Row = { class_session_id: string; title: string };
  type MediaRow = Row & { source_url: string | null; storage_path: string | null; thumbnail_path: string | null };

  const read = async <T extends Row>(table: "assignments" | "resources" | "media_items", columns: string) => {
    let q = supabase.from(table).select(columns).eq("portal_id", portalId).not("class_session_id", "is", null);
    if (ghost) q = q.eq("status", "published");
    const { data } = await q.order("created_at", { ascending: false }).limit(5000).returns<T[]>();
    return data ?? [];
  };

  const [assignments, resources, media] = await Promise.all([
    read<Row>("assignments", "class_session_id, title"),
    read<Row>("resources", "class_session_id, title"),
    read<MediaRow>("media_items", "class_session_id, title, source_url, storage_path, thumbnail_path"),
  ]);

  const out = new Map<string, ClassContents & { byKind: Record<ClassContentItem["kind"], string[]> }>();
  const entry = (id: string) => {
    let e = out.get(id);
    if (!e) {
      e = { assignments: 0, resources: 0, media: 0, items: [], cover: null, byKind: { assignment: [], media: [], resource: [] } };
      out.set(id, e);
    }
    return e;
  };

  for (const r of assignments) {
    const e = entry(r.class_session_id);
    e.assignments += 1;
    e.byKind.assignment.push(r.title);
  }
  for (const r of media) {
    const e = entry(r.class_session_id);
    e.media += 1;
    e.byKind.media.push(r.title);
    if (!e.cover) {
      const src = r.source_url ?? publicAssetUrl(r.storage_path);
      e.cover = publicAssetUrl(r.thumbnail_path) ?? (src ? (parseEmbed(src)?.thumbnailUrl ?? null) : null);
    }
  }
  for (const r of resources) {
    const e = entry(r.class_session_id);
    e.resources += 1;
    e.byKind.resource.push(r.title);
  }

  const result = new Map<string, ClassContents>();
  for (const [id, { byKind, ...e }] of out) {
    const items: ClassContentItem[] = [
      ...byKind.assignment.map((title) => ({ kind: "assignment" as const, title })),
      ...byKind.media.map((title) => ({ kind: "media" as const, title })),
      ...byKind.resource.map((title) => ({ kind: "resource" as const, title })),
    ];
    result.set(id, { ...e, items: items.slice(0, PREVIEW_ITEMS) });
  }
  return result;
}

/** Compact class list for form pickers ("which class is this for?"). */
export async function listClassOptions(portalId: string): Promise<{ id: string; title: string; starts_at: string }[]> {
  const sessions = await listClassSessions(portalId);
  return sessions
    .filter((s) => s.status !== "cancelled")
    .map((s) => ({ id: s.id, title: s.title, starts_at: s.starts_at }));
}
