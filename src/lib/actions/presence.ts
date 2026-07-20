"use server";

import { getUser } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Fire-and-forget presence ping used for live active-user counts. Throttled in
 * the query itself (only writes when last_seen is null or older than ~40s) so a
 * 60s client heartbeat costs at most one tiny write per user. No-op for
 * signed-out visitors; never throws (presence is best-effort).
 */
export async function heartbeatAction(): Promise<void> {
  try {
    const user = await getUser();
    if (!user) return;
    // Strip milliseconds — the value goes into a PostgREST `.or` filter, which
    // splits on "." and would mis-parse an ISO string containing ".123Z".
    const cutoff = new Date(Date.now() - 40_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    const admin = createAdminClient();
    await admin
      .from("profiles")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", user.id)
      .or(`last_seen_at.is.null,last_seen_at.lt.${cutoff}`);
  } catch {
    // best-effort — ignore
  }
}
