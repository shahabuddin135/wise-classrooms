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
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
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
