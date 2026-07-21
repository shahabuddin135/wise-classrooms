import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json, NotificationType } from "@/lib/supabase/database.types";

type Payload = Record<string, string | number | boolean | null>;

/** Create an in-app notification for one recipient (server-side only, best-effort). */
export async function notify(
  portalId: string,
  userId: string,
  type: NotificationType,
  payload: Payload = {}
): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("notifications").insert({
      portal_id: portalId,
      user_id: userId,
      type,
      payload: payload as Json,
    });
  } catch {
    // Notifications must never break the primary action.
  }
}

/**
 * Notify every active member of a portal (students + teachers) except the actor
 * who triggered the event. Best-effort; never throws.
 */
export async function notifyPortalMembers(
  portalId: string,
  actorId: string,
  type: NotificationType,
  payload: Payload = {}
): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: members } = await admin
      .from("portal_members")
      .select("user_id")
      .eq("portal_id", portalId)
      .eq("status", "active")
      .returns<{ user_id: string }[]>();
    const recipients = (members ?? []).map((m) => m.user_id).filter((id) => id !== actorId);
    await notifyMany(portalId, recipients, type, payload);
  } catch {
    /* best-effort */
  }
}

/** Notify only the active teachers (owner/admin) of a portal, except the actor. */
export async function notifyPortalTeachers(
  portalId: string,
  actorId: string,
  type: NotificationType,
  payload: Payload = {}
): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: teachers } = await admin
      .from("portal_members")
      .select("user_id")
      .eq("portal_id", portalId)
      .eq("status", "active")
      .in("role", ["owner", "admin"])
      .returns<{ user_id: string }[]>();
    const recipients = (teachers ?? []).map((t) => t.user_id).filter((id) => id !== actorId);
    await notifyMany(portalId, recipients, type, payload);
  } catch {
    /* best-effort */
  }
}

/** Notify many recipients of the same event. */
export async function notifyMany(
  portalId: string,
  userIds: string[],
  type: NotificationType,
  payload: Payload = {}
): Promise<void> {
  if (userIds.length === 0) return;
  try {
    const admin = createAdminClient();
    await admin.from("notifications").insert(
      userIds.map((userId) => ({
        portal_id: portalId,
        user_id: userId,
        type,
        payload: payload as Json,
      }))
    );
  } catch {
    /* best-effort */
  }
}
