import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Presence heartbeat.
 *
 * This used to be a server action. Next.js dispatches a browser's server actions
 * one at a time, so a heartbeat that happened to be in flight made the user's
 * next real click — save, publish, submit — wait behind it. A plain route handler
 * runs independently of that queue.
 *
 * Throttled in the query itself (writes only when last_seen is null or older than
 * ~40s), so a 60s client heartbeat costs at most one tiny write per user. A no-op
 * for signed-out visitors, and it never errors to the client: presence is
 * best-effort.
 */
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const user = await getUser();
    if (user) {
      // Strip milliseconds — the value goes into a PostgREST `.or` filter, which
      // splits on "." and would mis-parse an ISO string containing ".123Z".
      const cutoff = new Date(Date.now() - 40_000).toISOString().replace(/\.\d{3}Z$/, "Z");
      await createAdminClient()
        .from("profiles")
        .update({ last_seen_at: new Date().toISOString() })
        .eq("id", user.id)
        .or(`last_seen_at.is.null,last_seen_at.lt.${cutoff}`);
    }
  } catch {
    // best-effort — ignore
  }
  return new NextResponse(null, { status: 204 });
}
