import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPortalBySlug } from "@/lib/data/portals";
import { getPortalPresence } from "@/lib/data/presence";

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

/**
 * Who is online in one classroom, so the strip on the overview keeps up with
 * people arriving instead of freezing at whatever the page was rendered with.
 *
 * The read runs under the caller's own session: RLS returns co-members only, so
 * a non-member gets an empty list rather than a roster.
 */
export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return NextResponse.json({ online: [], total: 0 }, { status: 400 });
  try {
    const user = await getUser();
    if (!user) return NextResponse.json({ online: [], total: 0 }, { status: 401 });
    const view = await getPortalBySlug(slug);
    if (!view) return NextResponse.json({ online: [], total: 0 }, { status: 404 });
    const presence = await getPortalPresence(view.portal.id, {
      nameMode: view.portal.leaderboard_name_mode,
      viewerId: user.id,
      fullNames: view.isAdmin,
    });
    return NextResponse.json(presence, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ online: [], total: 0 }, { status: 200 });
  }
}
