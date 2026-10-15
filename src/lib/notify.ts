import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json, NotificationType } from "@/lib/supabase/database.types";
import { isEmailable } from "@/lib/email/template";
import { deliverNotificationEmails } from "@/lib/email/deliver";

type Payload = Record<string, string | number | boolean | null>;

/**
 * Notification fan-out — the bell, and email for the things that can't wait.
 *
 * Delivery is the bell in the header (plus the installed-app icon badge), and
 * for the short list of types in EMAILABLE, an email as well. There is still no
 * external push transport: routing every classroom event through a third-party
 * push service was more moving parts than the value justified, and it put a
 * setup step between a student and their notifications. Email needs no setup by
 * the student, because the address is already on their account.
 *
 * Three rules hold everywhere in this file:
 *   1. Notifications never break the primary action — every path is best-effort
 *      and swallows its own errors.
 *   2. Every notification carries the ids of the thing that changed, which the
 *      catalog turns into a route when it's read, so tapping one is never a
 *      dead end.
 *   3. Email goes out after the response, so a slow mail provider can never
 *      make handing in an assignment feel slow.
 */

/** Run work once the response is on its way, or inline if there is no request. */
function afterResponse(work: () => Promise<void>): void {
  try {
    after(work);
  } catch {
    // `after` needs a request scope. Outside one (a script, a test), just run it.
    void work().catch(() => {});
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

    // The route is worked out when the bell reads the notification, not baked
    // in here: pages move (the portal's #anchor sections became real pages),
    // and a stored link would keep pointing at the old place forever. A sender
    // can still pass an explicit `url` for something the catalog can't know.
    const routed: Payload = payload;

    const { data } = await admin
      .from("notifications")
      .insert(
        recipients.map((userId) => ({
          portal_id: portalId,
          user_id: userId,
          type,
          payload: routed as Json,
        }))
      )
      .select("id");

    const ids = (data ?? []).map((n) => n.id as string);
    if (ids.length > 0 && isEmailable(type)) {
      afterResponse(() => deliverNotificationEmails(ids));
    }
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
