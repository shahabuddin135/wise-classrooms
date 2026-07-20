import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type AuditEntry = Database["public"]["Tables"]["audit_logs"]["Row"] & {
  actor_display: string | null;
};

/**
 * AUDIT-01 — Portal audit log. RLS restricts SELECT to the portal owner, so this
 * returns rows only when the caller is the owner. Actor display names come from
 * profiles (never emails).
 */
export async function getAuditLog(portalId: string, limit = 100): Promise<AuditEntry[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("*")
    .eq("portal_id", portalId)
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<Database["public"]["Tables"]["audit_logs"]["Row"][]>();
  if (!data?.length) return [];

  const actorIds = [...new Set(data.map((r) => r.actor_id).filter((x): x is string => !!x))];
  const { data: profiles } = actorIds.length
    ? await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", actorIds)
        .returns<{ id: string; display_name: string }[]>()
    : { data: [] };
  const byId = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));

  return data.map((r) => ({
    ...r,
    actor_display: r.actor_id ? (byId.get(r.actor_id) ?? "Someone") : "System",
  }));
}
