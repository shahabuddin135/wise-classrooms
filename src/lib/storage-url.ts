import { publicEnv } from "@/lib/env";

/** Build a public URL for an object in the public_assets bucket. */
export function publicAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return `${publicEnv.supabaseUrl}/storage/v1/object/public/public_assets/${path}`;
}
