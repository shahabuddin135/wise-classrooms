import "server-only";
import { publicEnv } from "@/lib/env";

export type AuthProviders = { google: boolean };

/**
 * Which optional sign-in methods the Supabase project has switched on (AUTH-11).
 *
 * Google is configured in the Supabase dashboard, not in this app, so we ask
 * Supabase's public Auth settings rather than keep a second flag that can drift:
 * the button shows exactly when Google sign-in works, and a project without it
 * never renders a button that leads to an error page. Cached for five minutes;
 * any failure reads as "off".
 */
export async function getAuthProviders(): Promise<AuthProviders> {
  try {
    const res = await fetch(`${publicEnv.supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: publicEnv.supabaseKey },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return { google: false };
    const body = (await res.json()) as { external?: Record<string, unknown> };
    return { google: body.external?.google === true };
  } catch {
    return { google: false };
  }
}
