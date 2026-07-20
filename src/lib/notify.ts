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
