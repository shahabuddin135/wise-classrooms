import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyMany } from "@/lib/notify";
import { formatSessionTime } from "@/lib/class-schedule";

/**
 * Time-based reminders — the one job that can't be triggered by a user action.
 *
 *   class_reminder  a published class starts within the lead window
 *   class_started   a published class just went live (join link is open)
 *   due_soon        an assignment is due within 24 hours
 *
 * Every send is guarded by a timestamp column (`reminded_at`, `live_notified_at`,
 * `due_reminded_at`) written in the same pass, so running this job twice — or
 * retrying a failed run — never double-notifies anyone.
 *
 * Schedule it however you like; it's a plain authenticated GET:
 *   Vercel Cron   → vercel.json { "crons": [{ "path": "/api/cron/reminders", "schedule": "*\/5 * * * *" }] }
 *   Anything else → curl -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/reminders
 *
 * Auth: `CRON_SECRET` must match the bearer token (Vercel Cron sends it
 * automatically). Without the env var set the route refuses to run at all rather
 * than exposing an open notification trigger.
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** How far ahead a class gets its "starting soon" nudge. */
const REMINDER_LEAD_MINUTES = 30;
/** How far ahead an assignment due date gets its nudge. */
const DUE_LEAD_HOURS = 24;
/** Don't announce something the job missed by more than this — stale is noise. */
const STALENESS_MINUTES = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  return header === `Bearer ${secret}`;
}

async function activeMembers(portalId: string, studentsOnly = false): Promise<string[]> {
  const admin = createAdminClient();
  let q = admin
    .from("portal_members")
    .select("user_id")
    .eq("portal_id", portalId)
    .eq("status", "active");
  if (studentsOnly) q = q.eq("role", "student");
  const { data } = await q.returns<{ user_id: string }[]>();
  return (data ?? []).map((m) => m.user_id);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const staleFloor = new Date(now.getTime() - STALENESS_MINUTES * 60_000).toISOString();
  const counts = { reminders: 0, started: 0, due: 0 };

  // ---- 1. Classes starting soon -------------------------------------------
  const soonCeiling = new Date(now.getTime() + REMINDER_LEAD_MINUTES * 60_000).toISOString();
  const { data: soon } = await admin
    .from("class_sessions")
    .select("id, portal_id, title, starts_at")
    .eq("is_published", true)
    .eq("status", "scheduled")
    .is("reminded_at", null)
    .gt("starts_at", nowIso)
    .lte("starts_at", soonCeiling)
    .limit(100)
    .returns<{ id: string; portal_id: string; title: string; starts_at: string }[]>();

  for (const session of soon ?? []) {
    // Claim the row first: if the write fails we skip rather than risk a repeat.
    const { error } = await admin
      .from("class_sessions")
      .update({ reminded_at: nowIso })
      .eq("id", session.id)
      .is("reminded_at", null);
    if (error) continue;

    await notifyMany(session.portal_id, await activeMembers(session.portal_id), "class_reminder", {
      title: `${session.title} starts ${formatSessionTime(session.starts_at)}`,
      session_id: session.id,
      starts_at: session.starts_at,
    });
    counts.reminders += 1;
  }

  // ---- 2. Classes that just went live -------------------------------------
  const { data: live } = await admin
    .from("class_sessions")
    .select("id, portal_id, title, starts_at")
    .eq("is_published", true)
    .eq("status", "scheduled")
    .is("live_notified_at", null)
    .lte("starts_at", nowIso)
    .gte("starts_at", staleFloor)
    .limit(100)
    .returns<{ id: string; portal_id: string; title: string; starts_at: string }[]>();

  for (const session of live ?? []) {
    const { error } = await admin
      .from("class_sessions")
      .update({ live_notified_at: nowIso })
      .eq("id", session.id)
      .is("live_notified_at", null);
    if (error) continue;

    await notifyMany(session.portal_id, await activeMembers(session.portal_id), "class_started", {
      title: `${session.title} is live now — join in`,
      session_id: session.id,
    });
    counts.started += 1;
  }

  // ---- 3. Assignments due soon (students only) ----------------------------
  const dueCeiling = new Date(now.getTime() + DUE_LEAD_HOURS * 3_600_000).toISOString();
  const { data: due } = await admin
    .from("assignments")
    .select("id, portal_id, title, due_at")
    .eq("status", "published")
    .is("due_reminded_at", null)
    .not("due_at", "is", null)
    .gt("due_at", nowIso)
    .lte("due_at", dueCeiling)
    .limit(100)
    .returns<{ id: string; portal_id: string; title: string; due_at: string }[]>();

  for (const assignment of due ?? []) {
    const { error } = await admin
      .from("assignments")
      .update({ due_reminded_at: nowIso })
      .eq("id", assignment.id)
      .is("due_reminded_at", null);
    if (error) continue;

    await notifyMany(
      assignment.portal_id,
      await activeMembers(assignment.portal_id, true),
      "due_soon",
      {
        title: `${assignment.title} is due ${formatSessionTime(assignment.due_at)}`,
        assignment_id: assignment.id,
      }
    );
    counts.due += 1;
  }

  return NextResponse.json({ ok: true, at: nowIso, ...counts });
}
