/**
 * Centralized env access. Public vars are safe for the browser; the server secret
 * key is read lazily and only from server modules so it can never be bundled into
 * client code (CONSTRAINTS: service-role/secret key never reaches the browser).
 *
 * Supports both Supabase key schemes:
 *   - New:    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (sb_publishable_...) + SUPABASE_SECRET_KEY (sb_secret_...)
 *   - Legacy: NEXT_PUBLIC_SUPABASE_ANON_KEY (JWT)            + SUPABASE_SERVICE_ROLE_KEY (JWT)
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. See .env.example.`
    );
  }
  return value;
}

// Prefer the new publishable key; fall back to the legacy anon key.
const publishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Absolute site origin used to build email-confirmation and invite links.
 * Priority: explicit NEXT_PUBLIC_SITE_URL → Vercel's stable production domain →
 * the per-deployment Vercel URL → localhost. The VERCEL_* vars are only present
 * server-side (where these links are actually built), so on Vercel this resolves
 * to your real domain even if NEXT_PUBLIC_SITE_URL was never set.
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

export const publicEnv = {
  supabaseUrl: required(
    "NEXT_PUBLIC_SUPABASE_URL",
    process.env.NEXT_PUBLIC_SUPABASE_URL
  ),
  // Public, RLS-protected key sent to the browser.
  supabaseKey: required(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY)",
    publishableKey
  ),
  siteUrl: resolveSiteUrl(),
};

/**
 * Server-only secret key (bypasses RLS). Prefer the new secret key; fall back to
 * the legacy service-role key. Throws if neither is present.
 */
export function getSecretKey(): string {
  return required(
    "SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)",
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}
