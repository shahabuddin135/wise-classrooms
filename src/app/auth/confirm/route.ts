import { type NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NEXT_COOKIE } from "@/lib/auth/cookies";
import { createClient } from "@/lib/supabase/server";

/**
 * Email verification + password-recovery confirmation (AUTH-03/05).
 *
 * Handles BOTH link styles so confirmation works no matter how the Supabase
 * email template is configured:
 *   - token_hash + type  → verifyOtp  (works cross-device; recommended template)
 *   - code               → exchangeCodeForSession (PKCE; same-device only)
 *
 * `next` normally comes from the redirect URL embedded in the custom email
 * template, with the short-lived sign-up cookie as a fallback for older
 * templates. Path-only to prevent open redirects.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  const store = await cookies();
  const next = sanitizeNext(searchParams.get("next") ?? store.get(NEXT_COOKIE)?.value ?? null);

  const supabase = await createClient();
  let ok = false;

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  if (ok) {
    store.delete(NEXT_COOKIE);
    return NextResponse.redirect(new URL(next, request.url));
  }

  return NextResponse.redirect(new URL("/login?error=verify", request.url));
}

/** Only allow internal, path-relative redirects (open-redirect protection). */
function sanitizeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}
