"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, type ActionResult } from "@/lib/errors";
import { portalAction, throwWriteError } from "./portal-action";
import {
  parseInput,
  classCreateSchema,
  classUpdateSchema,
  classCancelSchema,
  seriesCreateSchema,
  scheduleSettingsSchema,
  uuid,
  type SeriesInput,
} from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { notifyPortalStudents } from "@/lib/notify";
import { appendAudit } from "@/lib/audit";
import { describeRule, expandSeries, formatRule, MAX_OCCURRENCES, type Rule } from "@/lib/schedule/recurrence";
import { planZoneRetime } from "@/lib/schedule/retime";
import { planSeriesUpdate } from "@/lib/schedule/series-plan";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Teacher-side schedule management (R2 P11).
 *
 * Writes go through the signed-in teacher's own client, so the class_sessions
 * and class_series RLS policies (admin of THIS portal) apply on top of the role
 * check. Every query is also filtered by portal_id: an id from another portal
 * matches nothing. Students hear about changes that affect them — a new class,
 * a move, a cancellation — and nothing else.
 */

type Session = Database["public"]["Tables"]["class_sessions"]["Row"];
type SessionInsert = Database["public"]["Tables"]["class_sessions"]["Insert"];
type Supabase = Awaited<ReturnType<typeof createClient>>;

async function assertAdmin(portalId: string) {
  await requireRole(portalId, ["admin", "owner"]);
  return requireUser();
}

async function loadSession(supabase: Supabase, portalId: string, classId: unknown): Promise<Session> {
  const id = parseInput(uuid, classId);
  const { data } = await supabase
    .from("class_sessions")
    .select("*")
    .eq("id", id)
    .eq("portal_id", portalId)
    .maybeSingle<Session>();
  if (!data) throw new AppError("NOT_FOUND", "That class isn't in this classroom.");
  return data;
}

/** A class that is published and hasn't finished yet is worth telling students about. */
const affectsStudents = (s: Pick<Session, "is_published" | "starts_at" | "duration_minutes">) =>
  s.is_published && Date.parse(s.starts_at) + s.duration_minutes * 60_000 > Date.now();

/** Postgres 42703: a column doesn't exist — migration 0023 hasn't been applied yet. */
function isMissingColumn(error: { code?: string } | null | undefined) {
  return error?.code === "42703" || error?.code === "PGRST204";
}
const NEEDS_0023 = "Recurring classes need database migration 0023. Apply it, then try again.";

// ---------------------------------------------------------------------------
// One class
// ---------------------------------------------------------------------------

export async function createClassAction(portalId: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(classCreateSchema, input);
    const supabase = await createClient();
    const { count } = await supabase
      .from("class_sessions")
      .select("id", { count: "exact", head: true })
      .eq("portal_id", portalId);
    const { data: row, error } = await supabase
      .from("class_sessions")
      .insert({
        portal_id: portalId,
        created_by: user.id,
        title: data.title,
        topic: data.topic || null,
        starts_at: new Date(data.starts_at).toISOString(),
        duration_minutes: data.duration_minutes,
        meet_url: data.meet_url ?? null,
        is_published: data.is_published,
        position: (count ?? 0) + 1,
      })
      .select("*")
      .single<Session>();
    if (error || !row) throwWriteError(error, "Could not add the class.");
    if (affectsStudents(row)) {
      await notifyPortalStudents(portalId, user.id, "class_scheduled", { title: row.title, class_session_id: row.id });
    }
    return { id: row.id };
  });
}

/**
 * Edit a class. Changing its start time is a MOVE: it needs a reason, keeps the
 * original slot in moved_from (so the tracker can say "was Sat 5 Sep"), clears
 * the reminder bookkeeping, detaches the class from its series, and tells
 * students. Moving it back to its original slot undoes the move.
 */
export async function updateClassAction(portalId: string, classId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const { reason, ...data } = parseInput(classUpdateSchema, input);
    const supabase = await createClient();
    const current = await loadSession(supabase, portalId, classId);

    const patch: Database["public"]["Tables"]["class_sessions"]["Update"] = { updated_by: user.id };
    if (data.title !== undefined) patch.title = data.title;
    if (data.topic !== undefined) patch.topic = data.topic || null;
    if (data.meet_url !== undefined) patch.meet_url = data.meet_url ?? null;
    if (data.is_published !== undefined) patch.is_published = data.is_published;

    let moved = false;
    const timingChanged =
      (data.starts_at !== undefined && Date.parse(data.starts_at) !== Date.parse(current.starts_at)) ||
      (data.duration_minutes !== undefined && data.duration_minutes !== current.duration_minutes);
    if (data.duration_minutes !== undefined) patch.duration_minutes = data.duration_minutes;

    if (data.starts_at !== undefined && Date.parse(data.starts_at) !== Date.parse(current.starts_at)) {
      const next = new Date(data.starts_at).toISOString();
      const original = current.moved_from ?? current.starts_at;
      patch.starts_at = next;
      patch.reminded_at = null;
      patch.live_notified_at = null;
      if (Date.parse(original) === Date.parse(next)) {
        // Back where it started: no longer a moved class.
        patch.status = current.status === "cancelled" ? "cancelled" : "scheduled";
        patch.moved_from = null;
        if (patch.status === "scheduled") patch.status_reason = null;
      } else {
        if (!reason) {
          throw new AppError("VALIDATION_ERROR", "Say why the class is moving, so students know.", {
            reason: ["Add a reason."],
          });
        }
        moved = true;
        patch.moved_from = original;
        patch.status_reason = reason;
        if (current.status !== "cancelled") patch.status = "rescheduled";
      }
    }
    // Hand-changed timing takes the class out of its series' control.
    if (timingChanged && current.series_id) patch.detached = true;

    let { error } = await supabase.from("class_sessions").update(patch).eq("id", current.id).eq("portal_id", portalId);
    if (isMissingColumn(error) && "detached" in patch) {
      delete patch.detached;
      ({ error } = await supabase.from("class_sessions").update(patch).eq("id", current.id).eq("portal_id", portalId));
    }
    if (error) throwWriteError(error, "Could not save the class.");

    const after = { ...current, ...patch } as Session;
    if (moved && affectsStudents(after)) {
      await notifyPortalStudents(portalId, user.id, "class_rescheduled", { title: after.title, class_session_id: after.id });
    } else if (data.is_published === true && !current.is_published && affectsStudents(after)) {
      await notifyPortalStudents(portalId, user.id, "class_scheduled", { title: after.title, class_session_id: after.id });
    }
  });
}

export async function cancelClassAction(portalId: string, classId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const { reason } = parseInput(classCancelSchema, input);
    const supabase = await createClient();
    const current = await loadSession(supabase, portalId, classId);
    const { error } = await supabase
      .from("class_sessions")
      .update({ status: "cancelled", status_reason: reason, updated_by: user.id })
      .eq("id", current.id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error, "Could not cancel the class.");
    await appendAudit({ portalId, actorId: user.id, action: "class.cancelled", entityType: "class_session", entityId: current.id, metadata: { reason } });
    if (affectsStudents(current)) {
      await notifyPortalStudents(portalId, user.id, "class_cancelled", { title: current.title, class_session_id: current.id });
    }
  });
}

export async function restoreClassAction(portalId: string, classId: string): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const supabase = await createClient();
    const current = await loadSession(supabase, portalId, classId);
    if (current.status !== "cancelled") return;
    const stillMoved = !!current.moved_from && Date.parse(current.moved_from) !== Date.parse(current.starts_at);
    const { error } = await supabase
      .from("class_sessions")
      .update({
        status: stillMoved ? "rescheduled" : "scheduled",
        status_reason: stillMoved ? current.status_reason : null,
        updated_by: user.id,
      })
      .eq("id", current.id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error, "Could not restore the class.");
    if (affectsStudents(current)) {
      await notifyPortalStudents(portalId, user.id, "class_scheduled", { title: current.title, class_session_id: current.id });
    }
  });
}

/** Delete one class. Its assignments, resources and media stay, back on the whole classroom (0021). */
export async function deleteClassAction(portalId: string, classId: string): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const supabase = await createClient();
    const current = await loadSession(supabase, portalId, classId);
    const { error } = await supabase.from("class_sessions").delete().eq("id", current.id).eq("portal_id", portalId);
    if (error) throwWriteError(error, "Could not delete the class.");
    await appendAudit({ portalId, actorId: user.id, action: "class.deleted", entityType: "class_session", entityId: current.id, metadata: { title: current.title } });
  });
}

// ---------------------------------------------------------------------------
// Recurring series
// ---------------------------------------------------------------------------

function ruleOf(data: SeriesInput): Rule {
  return {
    freq: data.freq,
    interval: data.interval,
    byDay: data.freq === "WEEKLY" ? data.days : [],
    until: data.until ?? null,
    count: data.count ?? null,
  };
}

function occurrences(data: SeriesInput): number[] {
  const rule = ruleOf(data);
  const result = expandSeries({ rule, startDate: data.start_date, startTime: data.start_time, timeZone: data.timezone });
  if (!result.ok) throw new AppError("VALIDATION_ERROR", result.error, { days: [result.error] });
  if (result.value.truncated) {
    throw new AppError("VALIDATION_ERROR", "That's more than 200 classes. Pick an earlier end date.", { until: ["Too many classes."] });
  }
  return result.value.starts;
}

/** Which of these classes have work or materials attached (and so must never be silently deleted). */
async function idsWithContent(supabase: Supabase, portalId: string, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const tables = ["assignments", "resources", "media_items"] as const;
  const results = await Promise.all(
    tables.map((t) => supabase.from(t).select("class_session_id").eq("portal_id", portalId).in("class_session_id", ids))
  );
  const out = new Set<string>();
  for (const { data } of results) for (const row of (data ?? []) as { class_session_id: string | null }[]) if (row.class_session_id) out.add(row.class_session_id);
  return out;
}

export async function createSeriesAction(portalId: string, input: unknown): Promise<ActionResult<{ id: string; created: number }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(seriesCreateSchema, input);
    const starts = occurrences(data);
    const supabase = await createClient();

    const { data: series, error } = await supabase
      .from("class_series")
      .insert({
        portal_id: portalId,
        title_prefix: data.title_prefix,
        rrule: formatRule(ruleOf(data)),
        start_date: data.start_date,
        start_time: data.start_time,
        duration_minutes: data.duration_minutes,
        timezone: data.timezone,
        meet_url: data.meet_url ?? null,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (error?.code === "42P01" || error?.code === "PGRST205") throw new AppError("CONFLICT", NEEDS_0023);
    if (error || !series) throwWriteError(error, "Could not create the series.");

    const { count } = await supabase.from("class_sessions").select("id", { count: "exact", head: true }).eq("portal_id", portalId);
    const base = count ?? 0;
    const rows: SessionInsert[] = starts.map((ms, i) => ({
      portal_id: portalId,
      created_by: user.id,
      title: `${data.title_prefix} ${base + i + 1}`,
      starts_at: new Date(ms).toISOString(),
      duration_minutes: data.duration_minutes,
      meet_url: data.meet_url ?? null,
      is_published: data.is_published,
      position: base + i + 1,
      series_id: series.id,
      series_slot: new Date(ms).toISOString(),
    }));
    const { error: insertError } = await supabase.from("class_sessions").insert(rows);
    if (insertError) {
      // Don't leave an empty series behind.
      await supabase.from("class_series").delete().eq("id", series.id).eq("portal_id", portalId);
      throwWriteError(insertError, "Could not create the classes.");
    }

    await appendAudit({ portalId, actorId: user.id, action: "class_series.created", entityType: "class_series", entityId: series.id, metadata: { classes: rows.length } });
    if (data.is_published) {
      await notifyPortalStudents(portalId, user.id, "class_scheduled", {
        title: `${rows.length} classes scheduled: ${describeRule(ruleOf(data), data.start_time)}`,
      });
    }
    return { id: series.id, created: rows.length };
  });
}

/**
 * Change a series. Only FUTURE classes that nobody changed by hand follow the
 * new rule: they are re-timed in order, extra new slots become new classes, and
 * classes the new rule no longer needs are deleted — unless work is attached,
 * in which case they stay and are detached. Past, moved, cancelled and
 * hand-edited classes are never touched.
 */
export async function updateSeriesAction(
  portalId: string,
  seriesId: string,
  input: unknown
): Promise<ActionResult<{ retimed: number; added: number; removed: number; kept: number }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(seriesCreateSchema, input);
    const id = parseInput(uuid, seriesId);
    const supabase = await createClient();
    const { data: series } = await supabase
      .from("class_series")
      .select("*")
      .eq("id", id)
      .eq("portal_id", portalId)
      .maybeSingle<Database["public"]["Tables"]["class_series"]["Row"]>();
    if (!series) throw new AppError("NOT_FOUND", "That series isn't in this classroom.");

    const now = Date.now();
    const starts = occurrences(data);
    const { data: sessions } = await supabase
      .from("class_sessions")
      .select("*")
      .eq("portal_id", portalId)
      .eq("series_id", id)
      .returns<Session[]>();
    const all = sessions ?? [];
    const candidates = all.filter((x) => Date.parse(x.starts_at) > now && x.status === "scheduled" && !x.detached).map((x) => x.id);
    const withContent = await idsWithContent(supabase, portalId, candidates);
    const plan = planSeriesUpdate({
      sessions: all.map((x) => ({ ...x, detached: x.detached ?? false })),
      newStarts: starts,
      now,
      durationMinutes: data.duration_minutes,
      oldMeetUrl: series.meet_url,
      newMeetUrl: data.meet_url ?? null,
      hasContent: (sid) => withContent.has(sid),
    });

    const { error: seriesError } = await supabase
      .from("class_series")
      .update({
        title_prefix: data.title_prefix,
        rrule: formatRule(ruleOf(data)),
        start_date: data.start_date,
        start_time: data.start_time,
        duration_minutes: data.duration_minutes,
        timezone: data.timezone,
        meet_url: data.meet_url ?? null,
        updated_by: user.id,
      })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (seriesError) throwWriteError(seriesError, "Could not save the series.");

    const updates = await Promise.all(
      plan.retime.map((r) =>
        supabase
          .from("class_sessions")
          .update({
            starts_at: r.starts_at,
            series_slot: r.starts_at,
            duration_minutes: data.duration_minutes,
            meet_url: r.meet_url,
            reminded_at: null,
            live_notified_at: null,
            updated_by: user.id,
          })
          .eq("id", r.id)
          .eq("portal_id", portalId)
      )
    );
    for (const { error } of updates) if (error) throwWriteError(error, "Could not update the classes.");

    if (plan.remove.length) {
      const { error } = await supabase.from("class_sessions").delete().in("id", plan.remove).eq("portal_id", portalId);
      if (error) throwWriteError(error, "Could not remove classes the new schedule drops.");
    }
    if (plan.detach.length) {
      const { error } = await supabase.from("class_sessions").update({ detached: true, updated_by: user.id }).in("id", plan.detach).eq("portal_id", portalId);
      if (error) throwWriteError(error);
    }
    if (plan.insert.length) {
      const { count } = await supabase.from("class_sessions").select("id", { count: "exact", head: true }).eq("portal_id", portalId);
      const baseN = count ?? 0;
      const { error } = await supabase.from("class_sessions").insert(
        plan.insert.map((iso, i) => ({
          portal_id: portalId,
          created_by: user.id,
          title: `${data.title_prefix} ${baseN + i + 1}`,
          starts_at: iso,
          duration_minutes: data.duration_minutes,
          meet_url: data.meet_url ?? null,
          is_published: data.is_published,
          position: baseN + i + 1,
          series_id: id,
          series_slot: iso,
        }))
      );
      if (error) throwWriteError(error, "Could not add the new classes.");
    }
    const retimed = plan.retime.length;
    const extra = plan.insert;
    const toDelete = plan.remove;
    const toKeep = plan.detach;

    await appendAudit({
      portalId,
      actorId: user.id,
      action: "class_series.updated",
      entityType: "class_series",
      entityId: id,
      metadata: { retimed, added: extra.length, removed: toDelete.length, kept: toKeep.length },
    });
    if (retimed + extra.length + toDelete.length > 0) {
      await notifyPortalStudents(portalId, user.id, "class_rescheduled", {
        title: `Class times changed: ${describeRule(ruleOf(data), data.start_time)}`,
      });
    }
    return { retimed, added: extra.length, removed: toDelete.length, kept: toKeep.length };
  });
}

/**
 * End a series. With `removeFuture`, its future classes that have nothing
 * attached and weren't changed by hand are deleted; everything else stays as
 * ordinary classes.
 */
export async function deleteSeriesAction(
  portalId: string,
  seriesId: string,
  input: unknown
): Promise<ActionResult<{ removed: number }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const id = parseInput(uuid, seriesId);
    const removeFuture = !!(input as { removeFuture?: unknown } | null)?.removeFuture;
    const supabase = await createClient();
    const { data: series } = await supabase.from("class_series").select("id").eq("id", id).eq("portal_id", portalId).maybeSingle();
    if (!series) throw new AppError("NOT_FOUND", "That series isn't in this classroom.");

    let removed = 0;
    if (removeFuture) {
      const { data: sessions } = await supabase
        .from("class_sessions")
        .select("id, starts_at, detached, status")
        .eq("portal_id", portalId)
        .eq("series_id", id)
        .returns<Pick<Session, "id" | "starts_at" | "detached" | "status">[]>();
      const now = Date.now();
      const candidates = (sessions ?? []).filter((s) => Date.parse(s.starts_at) > now && !s.detached && s.status === "scheduled").map((s) => s.id);
      const withContent = await idsWithContent(supabase, portalId, candidates);
      const ids = candidates.filter((c) => !withContent.has(c));
      if (ids.length) {
        const { error } = await supabase.from("class_sessions").delete().in("id", ids).eq("portal_id", portalId);
        if (error) throwWriteError(error, "Could not remove the future classes.");
      }
      removed = ids.length;
    }
    const { error } = await supabase.from("class_series").delete().eq("id", id).eq("portal_id", portalId);
    if (error) throwWriteError(error, "Could not end the series.");
    await appendAudit({ portalId, actorId: user.id, action: "class_series.deleted", entityType: "class_series", entityId: id, metadata: { removed } });
    return { removed };
  });
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export async function updateScheduleSettingsAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ retimed: number }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(scheduleSettingsSchema, input);
    const admin = createAdminClient();
    const { data: before } = await admin
      .from("portals")
      .select("class_timezone")
      .eq("id", portalId)
      .maybeSingle<{ class_timezone: string | null }>();

    // Portal rows are updated through the service client after the role check,
    // as the other portal settings are (portals has no admin UPDATE policy).
    const { error } = await admin
      .from("portals")
      .update({
        class_timezone: data.timezone,
        class_join_lead_minutes: data.join_lead_minutes,
        default_meet_url: data.default_meet_url,
      })
      .eq("id", portalId);
    if (error) throwWriteError(error, "Could not save schedule settings.");

    // The teacher asked for the classes already scheduled to keep their clock
    // time. The zone they were entered in comes from the form (it may have been
    // the teacher's own, when the classroom had no zone of its own); the stored
    // one is the fallback.
    const fromZone = data.retime_from ?? before?.class_timezone ?? null;
    if (!data.retime_existing || !data.timezone || !fromZone || fromZone === data.timezone) return { retimed: 0 };
    return { retimed: await retimeToZone(portalId, user.id, fromZone, data.timezone) };
  });
}

/**
 * Move every future class so its clock time survives a zone change: a class
 * entered as 8:00 pm in UTC becomes 8:00 pm in Asia/Karachi.
 *
 * This is a correction, not a reschedule — the classes are not marked "moved"
 * and no reason is asked for — but students are told once, because the time
 * they will see has really changed. Past classes are never touched.
 */
async function retimeToZone(portalId: string, userId: string, fromZone: string, toZone: string): Promise<number> {
  const supabase = await createClient();
  const now = Date.now();
  const { data: rows } = await supabase
    .from("class_sessions")
    .select("id, title, starts_at, is_published, duration_minutes")
    .eq("portal_id", portalId)
    .gt("starts_at", new Date(now).toISOString())
    .order("starts_at", { ascending: true })
    .limit(MAX_OCCURRENCES)
    .returns<Pick<Session, "id" | "title" | "starts_at" | "is_published" | "duration_minutes">[]>();

  const moves = planZoneRetime({ sessions: rows ?? [], fromZone, toZone, now });
  if (moves.length === 0) return 0;

  const results = await Promise.all(
    moves.map((m) =>
      supabase
        .from("class_sessions")
        .update({ starts_at: m.to, reminded_at: null, live_notified_at: null, updated_by: userId })
        .eq("id", m.id)
        .eq("portal_id", portalId)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throwWriteError(failed.error, "The zone was saved, but the classes could not all be moved.");

  // A series generates future classes from a wall-clock time in its own zone,
  // so it follows the classroom. Silent when 0023 isn't applied yet.
  await supabase.from("class_series").update({ timezone: toZone }).eq("portal_id", portalId).eq("timezone", fromZone);

  await appendAudit({
    portalId,
    actorId: userId,
    action: "schedule.retimed",
    entityType: "portal",
    entityId: portalId,
    metadata: { from: fromZone, to: toZone, classes: moves.length },
  });

  const byId = new Map((rows ?? []).map((r) => [r.id, r]));
  const visible = moves.filter((m) => byId.get(m.id)?.is_published);
  if (visible.length > 0) {
    await notifyPortalStudents(portalId, userId, "class_rescheduled", {
      // Students think in their own clock, not in zone names: tell them the
      // times changed and let the classes page show them the new ones.
      title: `${visible.length} class${visible.length === 1 ? "" : "es"} moved to a new time`,
    });
  }
  return moves.length;
}
