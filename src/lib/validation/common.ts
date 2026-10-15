import { z } from "zod";

/** Shared primitive schemas used across client forms and server actions. */

export const email = z.string().trim().toLowerCase().email("Enter a valid email address.");

export const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "That password is too long.");

export const displayName = z
  .string()
  .trim()
  .min(1, "Enter a display name.")
  .max(60, "That name is too long.");

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,30}$/, "3–30 lowercase letters, numbers, or underscores.");

export const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]{3,40}$/, "3–40 lowercase letters, numbers, or hyphens.");

export const uuid = z.string().uuid();

/**
 * An absolute web link. `z.string().url()` alone accepts `javascript:` and
 * `data:` URLs, which become script execution the moment one is rendered as a
 * link, so anything a user types that is later shown as a link goes through this.
 */
export const httpUrl = z
  .string()
  .trim()
  .max(2048, "That link is too long.")
  .url("Enter a valid URL.")
  .refine((u) => /^https?:\/\//i.test(u), "Links must start with http(s)://");

/**
 * Class code (D16): 6 chars from an unambiguous alphabet (no I, L, O, U, 0, 1).
 * Case-insensitive on entry; normalized to uppercase before hashing.
 */
export const classCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[2-9A-HJ-KM-NP-TV-Z]{6}$/, "Enter the 6-character class code.");

export const nickname = z.string().trim().min(1).max(30);
