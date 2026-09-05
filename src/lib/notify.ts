import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json, NotificationType } from "@/lib/supabase/database.types";
import { notificationDef, notificationRoute, pushBody } from "@/lib/notifications/catalog";
import { absoluteUrl, isPushConfigured, publishToTopic } from "@/lib/push/ntfy";

type Payload = Record<string, string | number | boolean | null>;

/**
 * Notification fan-out. Every call writes in-app rows (the bell) and, for anyone
 * who has switched push on, publishes to their private ntfy topic.
 *
 * Two rules hold everywhere in this file:
 *   1. Notifications never break the primary action — every path is best-effort
 *      and swallows its errors.
 *   2. Push bodies stay title-level. The row in the database can carry ids and
 *      context; the thing that lights up a lock screen says "Submission
 *      approved · Algebra" and nothing more.
 */

/** Cap the fan-out so one huge class can't stall a server action. */
const MAX_PUSH_PER_EVENT = 200;

type PortalRef = { name: string; slug: string };

async function getPortalRef(portalId: string): Promise<PortalRef> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("portals")
      .select("name, slug")
      .eq("id", portalId)
      .maybeSingle<PortalRef>();
    return { name: data?.name ?? "", slug: data?.slug ?? "" };
  } catch {
    return { name: "", slug: "" };
  }
}

/**
 * Push to everyone in `userIds` who has an enabled channel and hasn't muted this
 * kind. Runs after the in-app rows are safely written.
 */
async function pushToUsers(
  portal: PortalRef,
  userIds: string[],
  type: NotificationType,
  payload: Payload
): Promise<void> {
  if (!isPushConfigured() || userIds.length === 0) return;
  try {
    const admin = createAdminClient();
    const { data: channels } = await admin
      .from("push_channels")
      .select("user_id, topic, muted_types, verified_at")
      .in("user_id", userIds.slice(0, MAX_PUSH_PER_EVENT))
      .eq("enabled", true)
      .returns<
        { user_id: string; topic: string; muted_types: NotificationType[] | null; verified_at: string | null }[]
      >();

    const targets = (channels ?? []).filter((c) => !(c.muted_types ?? []).includes(type));
    if (targets.length === 0) return;

    const def = notificationDef(type);
    const route = notificationRoute(type, portal.slug, payload);
    const message = {
      title: def.label,
      body: pushBody(type, payload, portal.name),
      url: absoluteUrl(route),
      priority: def.priority,
      tags: def.tags,
    };

    const results = await Promise.allSettled(
      targets.map(async (c) => ({ userId: c.user_id, ok: await publishToTopic(c.topic, message) }))
    );

    // First successful delivery marks the channel as proven working, so the
    // settings screen can say "connected" instead of "waiting for a test".
    const newlyVerified = results
      .flatMap((r) => (r.status === "fulfilled" && r.value.ok ? [r.value.userId] : []))
      .filter((id) => targets.find((t) => t.user_id === id)?.verified_at == null);
    if (newlyVerified.length > 0) {
      await admin
        .from("push_channels")
        .update({ verified_at: new Date().toISOString() })
        .in("user_id", newlyVerified);
    }
  } catch {
    /* best-effort */
  }
}

/** Create an in-app notification for one recipient, and push it. */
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
    // One portal lookup serves both the stored route and the push message.
    const portal = await getPortalRef(portalId);

    // Attach the in-app route to the stored payload so the bell (and any later
    // reader) links straight to the thing that changed, even if the catalog
    // routing rules change afterwards. An explicit url in the payload wins.
    const routed: Payload =
      typeof payload.url === "string"
        ? payload
        : { ...payload, url: notificationRoute(type, portal.slug, payload) };

    await admin.from("notifications").insert(
      recipients.map((userId) => ({
        portal_id: portalId,
        user_id: userId,
        type,
        payload: routed as Json,
      }))
    );
    await pushToUsers(portal, recipients, type, routed);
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
