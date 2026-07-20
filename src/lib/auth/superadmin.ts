import "server-only";
import type { User } from "@supabase/supabase-js";
import { getUser, requireUser } from "./permissions";
import { getSuperAdminEmails } from "@/lib/env";
import { AppError } from "@/lib/errors";

/**
 * App-developer ("superadmin") gate. Access is granted purely by the env
 * allowlist (see getSuperAdminEmails) AND a verified email — it is never derived
 * from any in-app role or database row, so it can't be escalated through normal
 * usage. Email comparison is case-insensitive.
 */
export function isSuperAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getSuperAdminEmails().includes(email.trim().toLowerCase());
}

export function isSuperAdmin(user: User | null): boolean {
  return !!user && !!user.email_confirmed_at && isSuperAdminEmail(user.email);
}

/** The current user if they're a verified superadmin, else null. */
export async function getSuperAdmin(): Promise<User | null> {
  const user = await getUser();
  return isSuperAdmin(user) ? user : null;
}

/** Require a verified superadmin (403 otherwise). For server actions. */
export async function requireSuperAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isSuperAdmin(user)) {
    throw new AppError("FORBIDDEN", "Developer access only.");
  }
  return user;
}
