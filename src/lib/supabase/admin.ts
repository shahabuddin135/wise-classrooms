import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { publicEnv, getSecretKey } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Admin client — BYPASSES RLS (uses the Supabase secret / service-role key).
 * Server-only (the `server-only` import makes any accidental client import a
 * build error). Use ONLY inside trusted server functions that have already
 * verified authorization (e.g. award_xp, signed URL minting, seed). Never
 * expose to the browser.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    publicEnv.supabaseUrl,
    getSecretKey(),
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
