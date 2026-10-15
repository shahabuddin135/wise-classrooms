import { type NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { NEXT_COOKIE, REAUTH_PENDING_COOKIE } from "@/lib/auth/cookies";
import { markReauthenticated } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { safeInternalPath } from "@/lib/safe-redirect";

/**
 * OAuth callback (AUTH-11). Exchanges the authorization code for a session, then
 * redirects to the internal `next` path the sign-in started from: the query
 * param if present, else the short-lived cookie the action set (see
 * safe-redirect.ts).
 *
 * A Google reauth (AUTH-08) returns here too, marked by REAUTH_PENDING_COOKIE.
 * It opens the reauth window only when the account that signed in is the one
 * that asked. Any other account is signed straight back out, so picking the
 * wrong one in Google's chooser can't quietly swap who is signed in mid-task.
 * A reauth that fails or is cancelled goes back to the page it came from: the
 * user is still signed in there.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");

  const store = await cookies();
  const next = safeInternalPath(searchParams.get("next") ?? store.get(NEXT_COOKIE)?.value ?? null, "/me");
  const reauthUserId = store.get(REAUTH_PENDING_COOKIE)?.value;
  store.delete(NEXT_COOKIE);
  store.delete(REAUTH_PENDING_COOKIE);

  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  const nextQuery = next !== "/me" ? `&next=${encodeURIComponent(next)}` : "";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (!reauthUserId) return to(next);
      if (data.user.id === reauthUserId) {
        await markReauthenticated();
        return to(next);
      }
      await supabase.auth.signOut({ scope: "local" });
      return to(`/login?error=reauth${nextQuery}`);
    }
  }

  return reauthUserId ? to(next) : to(`/login?error=oauth${nextQuery}`);
}
