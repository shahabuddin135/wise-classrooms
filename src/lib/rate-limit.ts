import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError } from "@/lib/errors";

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/**
 * Fixed-window rate limit. Throws RATE_LIMITED (429) when exceeded. Fails OPEN on
 * limiter errors so an infra hiccup never blocks legitimate users.
 */
export async function enforceRateLimit(
  bucket: string,
  max: number,
  windowSeconds: number
): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: allowed, error } = await admin.rpc("check_rate_limit", {
      p_bucket: bucket,
      p_max: max,
      p_window_seconds: windowSeconds,
    });
    if (error) return; // fail open
    if (allowed === false) {
      throw new AppError("RATE_LIMITED", "Too many attempts. Please slow down and try again.");
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    // fail open on unexpected limiter errors
  }
}

/** Convenience: rate-limit by client IP for an action. */
export async function rateLimitByIp(action: string, max: number, windowSeconds: number) {
  const ip = await clientIp();
  await enforceRateLimit(`${action}:ip:${ip}`, max, windowSeconds);
}

/** Convenience: rate-limit by user id for an action. */
export async function rateLimitByUser(action: string, userId: string, max: number, windowSeconds: number) {
  await enforceRateLimit(`${action}:user:${userId}`, max, windowSeconds);
}
