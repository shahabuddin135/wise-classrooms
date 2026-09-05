import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth/permissions";
import type { Database, Json, NotificationType } from "@/lib/supabase/database.types";
import { notificationRoute } from "@/lib/notifications/catalog";

export type Notification = Database["public"]["Tables"]["notifications"]["Row"];

export type NotificationFeedItem = {
  id: string;
  type: NotificationType;
  title: string | null;
  createdAt: string;
  readAt: string | null;
  portalName: string;
  portalSlug: string;
  /** Where tapping this notification goes — the exact thing that changed. */
  href: string;
};

/** Recent notifications (read + unread) with portal name/slug for the header
 *  bell, plus the total unread count (for the badge + toast nudge). */
export async function getNotificationFeed(): Promise<{
  items: NotificationFeedItem[];
  unreadCount: number;
}> {
  const user = await getUser();
  if (!user) return { items: [], unreadCount: 0 };
  const supabase = await createClient();

  const [{ data }, { count }] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, type, payload, created_at, read_at, portal_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(15)
      .returns<
        {
          id: string;
          type: NotificationType;
          payload: Json;
          created_at: string;
          read_at: string | null;
          portal_id: string;
        }[]
      >(),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null),
  ]);

  const rows = data ?? [];
  if (rows.length === 0) return { items: [], unreadCount: count ?? 0 };

  const portalIds = Array.from(new Set(rows.map((r) => r.portal_id)));
  const { data: portals } = await supabase
    .from("portals")
    .select("id, name, slug")
    .in("id", portalIds)
    .returns<{ id: string; name: string; slug: string }[]>();
  const byId = new Map((portals ?? []).map((p) => [p.id, p]));

  const items: NotificationFeedItem[] = rows.map((r) => {
    const payload = (r.payload ?? {}) as Record<string, unknown>;
    const title = typeof payload.title === "string" && payload.title ? payload.title : null;
    const p = byId.get(r.portal_id);
    return {
      id: r.id,
      type: r.type,
      title,
      createdAt: r.created_at,
      readAt: r.read_at,
      portalName: p?.name ?? "",
      portalSlug: p?.slug ?? "",
      href: notificationRoute(r.type, p?.slug ?? "", payload),
    };
  });
  return { items, unreadCount: count ?? 0 };
}

export async function listNotifications(): Promise<{
  notifications: Notification[];
  unreadCount: number;
}> {
  const user = await getUser();
  if (!user) return { notifications: [], unreadCount: 0 };
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30)
    .returns<Notification[]>();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);

  return { notifications: data ?? [], unreadCount: count ?? 0 };
}
