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

/** Require a verified email (403 otherwise). Guests are refused: see requireParticipant. */
export async function requireVerified(): Promise<User> {
  const user = await requireUser();
  if (!user.email_confirmed_at) {
    throw new AppError("FORBIDDEN", "Please verify your email first.");
  }
  return user;
}

/**
 * A guest: a Supabase anonymous user who has not saved the account yet
 * (MEMORY D46). Saving links an email to the same user id, which clears this.
 */
export function isGuest(user: Pick<User, "is_anonymous"> | null | undefined): boolean {
  return user?.is_anonymous === true;
}

/**
 * Someone who may take part in a classroom: a verified email, or a guest.
 * Joining, invite links, pokes, uploads and submitting all use this. A guest
 * has no email to verify, which is the whole point of being one.
 */
export async function requireParticipant(): Promise<User> {
  const user = await requireUser();
  if (isGuest(user)) return user;
  if (!user.email_confirmed_at) {
    throw new AppError("FORBIDDEN", "Please verify your email first.");
  }
  return user;
}

/**
 * A saved account: not a guest, with a verified email. For anything involving
 * money, other people's contact details or AI spend (MEMORY D46). `what` ends
 * the sentence a guest sees: "Save your account to {what}."
 */
export async function requireSavedAccount(what = "do that"): Promise<User> {
  const user = await requireUser();
  if (isGuest(user)) {
    throw new AppError("FORBIDDEN", `Save your account to ${what}. It takes a minute, and everything you've made stays.`);
  }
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
    throw new AppError("FORBIDDEN", "You are not a member of this classroom.");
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
