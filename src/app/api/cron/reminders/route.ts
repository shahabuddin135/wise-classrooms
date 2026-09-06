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
 * It is a plain authenticated GET, so any scheduler can drive it:
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/reminders
 *
 * Scheduled by Supabase Cron (pg_cron + pg_net) — see supabase/cron/reminders.sql.
 * Supabase runs it every 5 minutes on the free plan, which Vercel Cron cannot do
 * below the Pro tier.
 *
 * HOW OFTEN IT RUNS CHANGES WHAT IT SHOULD SEND, so the window is configurable
 * rather than hard-coded:
 *
 *   every ~5 min  → REMINDER_WINDOW_MINUTES unset (30 min). Real "starting soon"
 *                   nudges and a live-now ping as the Join button opens.
 *   once a day    → REMINDER_WINDOW_MINUTES=1440. A morning digest of the day's
 *                   classes. The live-now ping switches itself off above a
 *                   2-hour window, because "class is live" for something that
 *                   started eleven hours ago is noise, not a notification.
 *
 * Auth: `CRON_SECRET` must match the bearer token (Vercel Cron sends it
 * automatically). Without the env var set the route refuses to run at all rather
 * than exposing an open notification trigger.
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** How far ahead an assignment due date gets its nudge. */
const DUE_LEAD_HOURS = 24;
/**
 * Above this window the job is running too infrequently for a "live now" ping to
 * be timely, so it is skipped rather than fired hours late.
 */
const LIVE_PING_MAX_WINDOW_MINUTES = 120;
/** Beyond this distance a reminder is a heads-up, not an imminent-start alert. */
const SOON_THRESHOLD_MINUTES = 180;

/**
 * How far ahead a class gets its reminder. Match this to the cron interval:
 * ~30 minutes for a job that runs every few minutes, 1440 for a daily digest.
 */
function reminderWindowMinutes(): number {
  const raw = Number(process.env.REMINDER_WINDOW_MINUTES);
  if (!Number.isFinite(raw)) return 30;
  return Math.min(2880, Math.max(5, Math.round(raw)));
}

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
  const windowMinutes = reminderWindowMinutes();
  // Never announce a class the job missed by more than one interval — a late
  // "live now" is worse than none.
  const staleFloor = new Date(
    now.getTime() - Math.min(60, windowMinutes * 2) * 60_000
  ).toISOString();
  const counts = { reminders: 0, started: 0, due: 0, windowMinutes };

  // ---- 1. Classes coming up within the window -----------------------------
  const soonCeiling = new Date(now.getTime() + windowMinutes * 60_000).toISOString();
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

    // Phrase it honestly for the distance: "starts in a moment" and "you have
    // this today" are different messages, and a daily digest must not claim the
    // first.
    const minutesAway = (Date.parse(session.starts_at) - now.getTime()) / 60_000;
    const when = formatSessionTime(session.starts_at);
    await notifyMany(session.portal_id, await activeMembers(session.portal_id), "class_reminder", {
      title:
        minutesAway <= SOON_THRESHOLD_MINUTES
          ? `${session.title} starts ${when}`
          : `${session.title} — ${when}`,
      session_id: session.id,
      starts_at: session.starts_at,
    });
    counts.reminders += 1;
  }

  // ---- 2. Classes that just went live -------------------------------------
  // Only worth sending when the job runs often enough to be timely.
  const { data: live } = windowMinutes > LIVE_PING_MAX_WINDOW_MINUTES ? { data: [] } : await admin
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
