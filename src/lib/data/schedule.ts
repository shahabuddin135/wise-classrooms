import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { DEFAULT_JOIN_LEAD_MINUTES, type ClassSessionView } from "@/lib/class-schedule";
import { listAssignments } from "./assignments";
import { listMedia, listResources } from "./content";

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
export async function listClassSessions(portalId: string, ghost = false): Promise<ClassSession[]> {
  const supabase = await reader(ghost);
  let q = supabase.from("class_sessions").select("*").eq("portal_id", portalId);
  if (ghost) q = q.eq("is_published", true);
  const { data } = await q
    .order("starts_at", { ascending: true })
    .order("position", { ascending: true })
    .limit(500)
    .returns<ClassSession[]>();
  return data ?? [];
}

/** Portal-level class defaults (meeting link, how early Join unlocks, timezone). */
export async function getClassSettings(portalId: string, ghost = false): Promise<ClassSettings> {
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
}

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
  }));
}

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
export async function getClassWithContent(portalId: string, classId: string, ghost = false) {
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
}
