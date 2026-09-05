"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import {
  parseInput,
  classSessionCreateSchema,
  classSessionUpdateSchema,
  classSessionStatusSchema,
  classSessionBulkSchema,
  classSettingsSchema,
} from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { notifyPortalMembers } from "@/lib/notify";
import { appendAudit } from "@/lib/audit";
import { formatSessionTime } from "@/lib/class-schedule";
import type { ClassSession } from "@/lib/data/schedule";
import type { Database } from "@/lib/supabase/database.types";

type ClassSessionPatch = Database["public"]["Tables"]["class_sessions"]["Update"];
type PortalPatch = Database["public"]["Tables"]["portals"]["Update"];

/**
 * Class schedule mutations (CLASS-01..08). Teachers own the calendar; students
 * only ever read it. Every write re-verifies admin/owner membership on the
 * server and is scoped by `portal_id` so one class's ids can't reach another's.
 */

async function assertAdmin(portalId: string) {
  await requireRole(portalId, ["admin", "owner"]);
  return requireUser();
}

function serverError(): never {
  throw new AppError("SERVER_ERROR", "Could not save the change.");
}

/** Refresh the class page (and manage board) after a schedule change. */
async function revalidatePortal(portalId: string) {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("portals")
      .select("slug")
      .eq("id", portalId)
      .maybeSingle<{ slug: string }>();
    if (data?.slug) {
      revalidatePath(`/p/${data.slug}`);
      revalidatePath(`/p/${data.slug}/manage`);
    }
  } catch {
    /* a stale page is recoverable; a thrown error here is not worth it */
  }
}

async function loadSession(portalId: string, id: string): Promise<ClassSession> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("class_sessions")
    .select("*")
    .eq("id", id)
    .eq("portal_id", portalId)
    .maybeSingle<ClassSession>();
  if (!data) throw new AppError("NOT_FOUND", "That class is no longer on the schedule.");
  return data;
}

// ===========================================================================
// Create
// ===========================================================================
export async function createClassSessionAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return actionGuard(async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(classSessionCreateSchema, input);
    const supabase = await createClient();

    const { data: row, error } = await supabase
      .from("class_sessions")
      .insert({
        portal_id: portalId,
        created_by: user.id,
        title: data.title,
        topic: data.topic || null,
        starts_at: new Date(data.starts_at).toISOString(),
        duration_minutes: data.duration_minutes,
        meet_url: data.meet_url || null,
        is_published: data.is_published,
        position: data.position ?? 0,
      })
      .select("id")
      .single();
    if (error || !row) serverError();

    if (data.is_published) {
      await notifyPortalMembers(portalId, user.id, "class_scheduled", {
        title: `${data.title} — ${formatSessionTime(data.starts_at)}`,
        session_id: row.id,
        starts_at: data.starts_at,
      });
    }
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "class_session.create",
      entityType: "class_session",
      entityId: row.id,
    });
    await revalidatePortal(portalId);
    return { id: row.id };
  });
}

/**
 * Add a whole term at once. The browser expands the weekly pattern into concrete
 * local datetimes (so a class at 6pm stays at 6pm across a daylight-saving
 * change) and this only validates and inserts.
 */
export async function bulkCreateClassSessionsAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ created: number }>> {
  return actionGuard(async () => {
    const user = await assertAdmin(portalId);
    const { sessions } = parseInput(classSessionBulkSchema, input);
    const supabase = await createClient();

    const { error } = await supabase.from("class_sessions").insert(
      sessions.map((s, i) => ({
        portal_id: portalId,
        created_by: user.id,
        title: s.title,
        topic: s.topic || null,
        starts_at: new Date(s.starts_at).toISOString(),
        duration_minutes: s.duration_minutes,
        meet_url: s.meet_url || null,
        is_published: true,
        position: i,
      }))
    );
    if (error) serverError();

    // One notification for the batch, not one per class — nobody wants 24 pings.
    await notifyPortalMembers(portalId, user.id, "class_scheduled", {
      title: `${sessions.length} classes added to the schedule`,
      count: sessions.length,
    });
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "class_session.bulk_create",
      entityType: "class_session",
      metadata: { count: sessions.length },
    });
    await revalidatePortal(portalId);
    return { created: sessions.length };
  });
}

// ===========================================================================
// Update
// ===========================================================================
export async function updateClassSessionAction(
  portalId: string,
  id: string,
  input: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(classSessionUpdateSchema, input);
    const supabase = await createClient();

    const patch: ClassSessionPatch = { updated_by: user.id };
    if (data.title !== undefined) patch.title = data.title;
    if (data.topic !== undefined) patch.topic = data.topic || null;
    if (data.starts_at !== undefined) patch.starts_at = new Date(data.starts_at).toISOString();
    if (data.duration_minutes !== undefined) patch.duration_minutes = data.duration_minutes;
    if (data.meet_url !== undefined) patch.meet_url = data.meet_url || null;
    if (data.is_published !== undefined) patch.is_published = data.is_published;

    const { error } = await supabase
      .from("class_sessions")
      .update(patch)
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) serverError();
    await revalidatePortal(portalId);
  });
}

/**
 * The class tracker: record what actually happened to a scheduled class.
 *
 *   completed   — confirm it was held (the roadmap does this on its own once the
 *                 end time passes, so this is only for closing one out early)
 *   cancelled   — called off; the slot stays visible with the reason, because a
 *                 class that silently vanishes is what students complain about
 *   rescheduled — moved in place: `starts_at` changes, `moved_from` keeps the
 *                 original slot, and the class carries on counting down
 *   scheduled   — undo any of the above
 */
export async function setClassSessionStatusAction(
  portalId: string,
  id: string,
  input: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(classSessionStatusSchema, input);
    const session = await loadSession(portalId, id);
    const supabase = await createClient();

    const patch: ClassSessionPatch = { updated_by: user.id };

    if (data.status === "rescheduled") {
      // Move the same class rather than leaving a tombstone: one class, one row,
      // with its history attached.
      patch.starts_at = new Date(data.new_starts_at!).toISOString();
      patch.moved_from = session.moved_from ?? session.starts_at;
      patch.status = "scheduled";
      patch.status_reason = data.reason ?? null;
    } else if (data.status === "cancelled") {
      patch.status = "cancelled";
      patch.status_reason = data.reason ?? null;
    } else {
      patch.status = data.status;
      patch.status_reason = data.reason || null;
    }

    const { error } = await supabase
      .from("class_sessions")
      .update(patch)
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) serverError();

    // Only interrupt people for the two changes that break their plans.
    if (session.is_published && data.status === "cancelled") {
      await notifyPortalMembers(portalId, user.id, "class_cancelled", {
        title: `${session.title} — ${formatSessionTime(session.starts_at)}`,
        reason: data.reason ?? "",
        session_id: id,
      });
    } else if (session.is_published && data.status === "rescheduled") {
      await notifyPortalMembers(portalId, user.id, "class_rescheduled", {
        title: `${session.title} moved to ${formatSessionTime(data.new_starts_at!)}`,
        reason: data.reason ?? "",
        session_id: id,
      });
    }

    await appendAudit({
      portalId,
      actorId: user.id,
      action: `class_session.${data.status}`,
      entityType: "class_session",
      entityId: id,
    });
    await revalidatePortal(portalId);
  });
}

export async function deleteClassSessionAction(portalId: string, id: string): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("class_sessions")
      .delete()
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) serverError();
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "class_session.delete",
      entityType: "class_session",
      entityId: id,
    });
    await revalidatePortal(portalId);
  });
}

// ===========================================================================
// Portal-level class settings
// ===========================================================================
export async function updateClassSettingsAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(classSettingsSchema, input);
    const supabase = await createClient();

    const patch: PortalPatch = {};
    if (data.default_meet_url !== undefined) patch.default_meet_url = data.default_meet_url || null;
    if (data.class_join_lead_minutes !== undefined)
      patch.class_join_lead_minutes = data.class_join_lead_minutes;
    if (data.class_timezone !== undefined) patch.class_timezone = data.class_timezone || null;
    if (Object.keys(patch).length === 0) return;

    const { error } = await supabase.from("portals").update(patch).eq("id", portalId);
    if (error) serverError();
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "class_settings.update",
      entityType: "portal",
      entityId: portalId,
    });
    await revalidatePortal(portalId);
  });
}
