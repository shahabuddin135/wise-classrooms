import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";
import type { MemberRole } from "@/lib/supabase/database.types";

export const REAUTH_COOKIE = "wp_reauth_at";
export const REAUTH_WINDOW_MINUTES = 10;

/**
 * Current authenticated user, or null.
 *
 * `supabase.auth.getUser()` is a network round-trip to the Auth server — it
 * re-validates the token rather than trusting the cookie, which is what makes it
 * safe to authorize with. A single portal page used to call it ~8 times (layout,
 * header, page, sections, each data helper), paying that round-trip every time.
 * React's `cache` shares one result across everything rendered for a request,
 * and a new request always starts fresh, so no identity leaks between requests.
 */
export const getUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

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

/** Whether this browser re-authenticated within the reauth window. */
export async function hasRecentReauth(): Promise<boolean> {
  const store = await cookies();
  const stamp = store.get(REAUTH_COOKIE)?.value;
  const at = stamp ? Date.parse(stamp) : NaN;
  return (
    Number.isFinite(at) &&
    Date.now() - at <= REAUTH_WINDOW_MINUTES * 60_000
  );
}

/** Require a recently-authenticated session for high-risk owner actions. */
export async function requireRecentReauth(): Promise<void> {
  if (!(await hasRecentReauth())) {
    throw new AppError("REAUTH_REQUIRED", "Please confirm your password to continue.");
  }
}

/** Open the reauth window for this browser (password or Google confirmed). */
export async function markReauthenticated(): Promise<void> {
  const store = await cookies();
  store.set(REAUTH_COOKIE, new Date().toISOString(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: REAUTH_WINDOW_MINUTES * 60,
  });
}
