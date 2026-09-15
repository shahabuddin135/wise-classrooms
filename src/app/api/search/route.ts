import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { searchPortal } from "@/lib/data/search";
import { enforceRateLimit, clientIp } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";

/**
 * GET /api/search?portal={uuid}&q={text}
 *
 * A route handler rather than a server action on purpose: server actions run one
 * at a time per browser, so every keystroke would queue behind the last, and
 * they can't be cancelled. A GET can be aborted by the next keystroke and runs
 * in parallel with anything else the page is doing.
 *
 * The portal is resolved through RLS (a private classroom the caller can't see
 * is "not found", same as its pages), and results come from RLS-scoped queries.
 * Responses are never cached: they are specific to the person asking.
 */
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest) {
  const portalId = request.nextUrl.searchParams.get("portal") ?? "";
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 100);
  if (!UUID.test(portalId)) return NextResponse.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  if (!q.trim()) return NextResponse.json({ results: [] }, { headers: NO_STORE });

  try {
    const user = await getUser();
    const supabase = await createClient();
    const [, portal] = await Promise.all([
      // Generous for typing, tight enough to stop scraping.
      enforceRateLimit(user ? `search:user:${user.id}` : `search:ip:${await clientIp()}`, 120, 60),
      supabase.from("portals").select("slug").eq("id", portalId).maybeSingle<{ slug: string }>(),
    ]);
    if (!portal.data) return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
    const results = await searchPortal(portalId, portal.data.slug, q);
    return NextResponse.json({ results }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError && err.code === "RATE_LIMITED") {
      return NextResponse.json({ error: "Slow down" }, { status: 429, headers: NO_STORE });
    }
    return NextResponse.json({ error: "Search failed" }, { status: 500, headers: NO_STORE });
  }
}
