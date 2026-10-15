import "server-only";
import { createHash, createHmac, hkdfSync } from "crypto";
import { publicEnv } from "@/lib/env";

/**
 * Family link tokens (migration 0032).
 *
 * The database stores only SHA-256(token). The token is an HMAC of the link's
 * id under a key only the server has, so next week's note can carry the same
 * link without any table holding a working token. If the key ever changes,
 * the stored hash stops matching and the page offers a fresh link; links
 * already sent keep working, because their hash is still the stored one.
 */

function linkKey(): Buffer {
  const base =
    process.env.FAMILY_LINKS_SECRET?.trim() || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("There is no server key to make family links with.");
  return Buffer.from(hkdfSync("sha256", base, "wise-portals", "wise-portals/family-links/v1", 32));
}

/** 32 URL-safe characters (192 bits), the same every time for the same link. */
export function familyToken(linkId: string): string {
  return createHmac("sha256", linkKey()).update(`family-link:${linkId}`).digest("base64url").slice(0, 32);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A token as it may appear in a URL: anything else is not looked up at all. */
export function isWellFormedToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{32}$/.test(token);
}

export function familyUrl(token: string): string {
  return `${publicEnv.siteUrl}/r/${token}`;
}
