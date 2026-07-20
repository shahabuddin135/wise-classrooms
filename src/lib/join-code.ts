import "server-only";
import { createHash, randomInt } from "crypto";

/**
 * Class-code generation + hashing (D16).
 * Alphabet excludes ambiguous glyphs (I, L, O, U, 0, 1) — matches the `classCode`
 * validation schema. Codes are stored only as a SHA-256 hash (join_code_hash);
 * the raw code is shown to the owner once and never persisted.
 */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ"; // 30 chars

export function generateClassCode(length = 6): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[randomInt(ALPHABET.length)];
  }
  return out;
}

/** Normalize (uppercase/trim) then SHA-256. Comparison is done server-side. */
export function hashJoinCode(code: string): string {
  return createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
}
