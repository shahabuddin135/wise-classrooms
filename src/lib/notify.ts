import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json, NotificationType } from "@/lib/supabase/database.types";
import { notificationRoute } from "@/lib/notifications/catalog";

type Payload = Record<string, string | number | boolean | null>;

/**
 * Notification fan-out — in-app records only.
 *
 * Delivery is the bell in the header (plus the installed-app icon badge). There
 * is deliberately no external push transport: routing every classroom event
 * through a third-party HTTPS service was more moving parts than the value
 * justified, and it put a setup step between a student and their notifications.
 *
 * Two rules hold everywhere in this file:
 *   1. Notifications never break the primary action — every path is best-effort
 *      and swallows its own errors.
 *   2. Every notification carries the route to the thing that changed, resolved
 *      at send time, so tapping one is never a dead end.
 */

async function portalSlug(portalId: string): Promise<string> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("portals")
      .select("slug")
      .eq("id", portalId)
      .maybeSingle<{ slug: string }>();
    return data?.slug ?? "";
  } catch {
    return "";
  }
}

/** Create an in-app notification for one recipient. */
export async function notify(
  portalId: string,
  userId: string,
  type: NotificationType,
  payload: Payload = {}
): Promise<void> {
  await notifyMany(portalId, [userId], type, payload);
}

/** Notify many recipients of the same event. */
export async function notifyMany(
  portalId: string,
  userIds: string[],
  type: NotificationType,
  payload: Payload = {}
): Promise<void> {
  const recipients = Array.from(new Set(userIds)).filter(Boolean);
  if (recipients.length === 0) return;
  try {
    const admin = createAdminClient();

    // Store the route alongside the payload so the bell links straight to what
    // changed, even if the catalog's routing rules change later.
    const routed: Payload =
      typeof payload.url === "string"
        ? payload
        : { ...payload, url: notificationRoute(type, await portalSlug(portalId), payload) };

    await admin.from("notifications").insert(
      recipients.map((userId) => ({
        portal_id: portalId,
        user_id: userId,
        type,
        payload: routed as Json,
      }))
    );
  } catch {
    // Notifications must never break the primary action.
  }
}

/** Active member ids for a portal, minus the person who caused the event. */
async function recipientsFor(
  portalId: string,
  actorId: string,
  roles?: ("owner" | "admin" | "student")[]
): Promise<string[]> {
  try {
    const admin = createAdminClient();
    let query = admin
      .from("portal_members")
      .select("user_id")
      .eq("portal_id", portalId)
      .eq("status", "active");
    if (roles) query = query.in("role", roles);
    const { data } = await query.returns<{ user_id: string }[]>();
    return (data ?? []).map((m) => m.user_id).filter((id) => id !== actorId);
  } catch {
    return [];
  }
}

/** Notify every active member of a portal except the actor who triggered it. */
export async function notifyPortalMembers(
  portalId: string,
  actorId: string,
  type: NotificationType,
  payload: Payload = {}
): Promise<void> {
  await notifyMany(portalId, await recipientsFor(portalId, actorId), type, payload);
}

/** Notify only the active teachers (owner/admin) of a portal, except the actor. */
export async function notifyPortalTeachers(
  portalId: string,
  actorId: string,
  type: NotificationType,
  payload: Payload = {}
): Promise<void> {
  await notifyMany(portalId, await recipientsFor(portalId, actorId, ["owner", "admin"]), type, payload);
}

/** Notify only the active students of a portal, except the actor. */
export async function notifyPortalStudents(
  portalId: string,
  actorId: string,
  type: NotificationType,
  payload: Payload = {}
): Promise<void> {
  await notifyMany(portalId, await recipientsFor(portalId, actorId, ["student"]), type, payload);
}
