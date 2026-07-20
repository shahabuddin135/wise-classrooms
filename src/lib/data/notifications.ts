import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth/permissions";
import type { Database } from "@/lib/supabase/database.types";

export type Notification = Database["public"]["Tables"]["notifications"]["Row"];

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
