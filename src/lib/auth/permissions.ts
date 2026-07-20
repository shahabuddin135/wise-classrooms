import "server-only";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";
import type { MemberRole } from "@/lib/supabase/database.types";

export const REAUTH_COOKIE = "wp_reauth_at";
export const REAUTH_WINDOW_MINUTES = 10;

/** Current authenticated user, or null. Derived from the session cookie only. */
export async function getUser(): Promise<User | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/** Require an authenticated user (401 otherwise). */
export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return user;
}

/** Require a verified email (403 otherwise) — gates joining and submitting. */
export async function requireVerified(): Promise<User> {
  const user = await requireUser();
  if (!user.email_confirmed_at) {
    throw new AppError("FORBIDDEN", "Please verify your email first.");
  }
  return user;
}

/**
 * Require active membership in a portal; returns the caller's role.
 * Reads via the RLS-scoped server client (a user can always read their own row).
 */
export async function requireMembership(portalId: string): Promise<MemberRole> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("portal_members")
    .select("role, status")
    .eq("portal_id", portalId)
    .eq("user_id", user.id)
    .maybeSingle<{ role: MemberRole; status: string }>();

  if (error) throw new AppError("SERVER_ERROR", "Could not verify membership.");
  if (!data || data.status !== "active") {
    throw new AppError("FORBIDDEN", "You are not a member of this portal.");
  }
  return data.role;
}

/** Require one of the given roles in a portal (403 otherwise). */
export async function requireRole(
  portalId: string,
  roles: MemberRole[]
): Promise<MemberRole> {
  const role = await requireMembership(portalId);
  if (!roles.includes(role)) {
    throw new AppError("FORBIDDEN", "You do not have permission to do that.");
  }
  return role;
}

/** Require a recently-authenticated session for high-risk owner actions. */
export async function requireRecentReauth(): Promise<void> {
  const store = await cookies();
  const stamp = store.get(REAUTH_COOKIE)?.value;
  const at = stamp ? Date.parse(stamp) : NaN;
  const fresh =
    Number.isFinite(at) &&
    Date.now() - at <= REAUTH_WINDOW_MINUTES * 60_000;
  if (!fresh) {
    throw new AppError("REAUTH_REQUIRED", "Please confirm your password to continue.");
  }
}
