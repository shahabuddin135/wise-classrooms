"use server";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import {
  parseInput,
  signupSchema,
  loginSchema,
  resendEmailSchema,
  resetRequestSchema,
  resetConfirmSchema,
  reauthSchema,
  updateProfileSchema,
} from "@/lib/validation";
import {
  requireUser,
  REAUTH_COOKIE,
  REAUTH_WINDOW_MINUTES,
} from "@/lib/auth/permissions";
import { rateLimitByIp, enforceRateLimit } from "@/lib/rate-limit";

const secureCookie = process.env.NODE_ENV === "production";

// Auth throttles are per-IP. A whole class often shares one public IP (school
// NAT), so these ceilings are generous enough for a 30-40 student cohort to sign
// up / sign in together within a window while still capping single-IP abuse.
const SIGNUP_MAX_PER_IP = 40; // per hour
const LOGIN_MAX_PER_IP = 40; // per 15 min
const RESEND_MAX_PER_IP = 20; // per hour
const RESEND_MAX_PER_EMAIL = 4; // per hour — don't let one inbox get spammed

/**
 * AUTH-01 — Sign up. Sends a verification email. Returns a generic success even
 * for already-registered emails (Supabase obscures this) to avoid user enumeration.
 */
export async function signupAction(input: unknown, next?: string): Promise<ActionResult> {
  return actionGuard(async () => {
    await rateLimitByIp("signup", SIGNUP_MAX_PER_IP, 3600);
    const data = parseInput(signupSchema, input);
    // Carry an internal `next` (e.g. an invite link) through the email round-trip
    // so verifying the account lands the user where they started. Path-only to
    // prevent open redirects.
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
    const confirmUrl = safeNext
      ? `${publicEnv.siteUrl}/auth/confirm?next=${encodeURIComponent(safeNext)}`
      : `${publicEnv.siteUrl}/auth/confirm`;

    // Persist `next` so it survives the email round-trip even for the
    // device-independent token_hash link (which can't carry a query we control).
    if (safeNext) {
      const store = await cookies();
      store.set(NEXT_COOKIE, safeNext, {
        httpOnly: true,
        sameSite: "lax",
        secure: secureCookie,
        path: "/",
        maxAge: 60 * 60,
      });
    }

    const supabase = await createClient();
    const { error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        emailRedirectTo: confirmUrl,
        data: { display_name: data.display_name },
      },
    });
    if (error) {
      // Surface deliverability problems clearly — at scale the most common cause
      // is the email provider's send limit, not the user's input. Never reveal
      // whether the address already exists (Supabase obscures that on its own).
      if (error.status === 429 || /rate limit|too many/i.test(error.message)) {
        throw new AppError(
          "RATE_LIMITED",
          "We're sending a lot of verification emails right now. Please wait a minute and try again."
        );
      }
      if (/email/i.test(error.message) && /(send|smtp|deliver)/i.test(error.message)) {
        throw new AppError(
          "SERVER_ERROR",
          "We couldn't send the verification email. Please try again shortly."
        );
      }
      throw new AppError("VALIDATION_ERROR", "Could not create your account. Please try again.");
    }
  });
}

/**
 * AUTH-01b — Resend the sign-up verification email. Generic success (no
 * enumeration) and double rate-limited (per IP + per email) so it's safe to
 * expose a "didn't get it?" button. Carries `next` through like sign-up.
 */
export async function resendVerificationAction(
  email: unknown,
  next?: string
): Promise<ActionResult> {
  return actionGuard(async () => {
    const value = parseInput(resendEmailSchema, email);
    await rateLimitByIp("resend", RESEND_MAX_PER_IP, 3600);
    await enforceRateLimit(`resend:email:${value}`, RESEND_MAX_PER_EMAIL, 3600);

    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
    const confirmUrl = safeNext
      ? `${publicEnv.siteUrl}/auth/confirm?next=${encodeURIComponent(safeNext)}`
      : `${publicEnv.siteUrl}/auth/confirm`;

    const supabase = await createClient();
    // Best-effort: never reveal whether the address exists or is already verified.
    await supabase.auth.resend({
      type: "signup",
      email: value,
      options: { emailRedirectTo: confirmUrl },
    });
  });
}

/** AUTH-02 — Log in with email + password. */
export async function loginAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    await rateLimitByIp("login", LOGIN_MAX_PER_IP, 900);
    const data = parseInput(loginSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });
    if (error) {
      if (/email not confirmed/i.test(error.message)) {
        throw new AppError("FORBIDDEN", "Please verify your email first — check your inbox.");
      }
      throw new AppError("UNAUTHENTICATED", "That email or password is incorrect.");
    }
  });
}

/** AUTH-07 — Sign out (current device). */
export async function signoutAction(): Promise<ActionResult> {
  return actionGuard(async () => {
    const supabase = await createClient();
    await supabase.auth.signOut();
  });
}

/** AUTH-04 — Request password reset. Always generic (no enumeration). */
export async function resetRequestAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    await rateLimitByIp("reset", 5, 3600);
    const data = parseInput(resetRequestSchema, input);
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(data.email, {
      redirectTo: `${publicEnv.siteUrl}/auth/confirm?next=/reset-password`,
    });
    // Intentionally no error surfaced — response is uniform.
  });
}

/** AUTH-05 — Confirm password reset (caller is in a recovery session). */
export async function resetConfirmAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    await requireUser(); // recovery session established by the confirm route
    const data = parseInput(resetConfirmSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password: data.password });
    if (error) {
      throw new AppError("VALIDATION_ERROR", "Could not update your password. The link may have expired.");
    }
  });
}

/** AUTH-08 — Reauthenticate for high-risk actions; stamps a short-lived cookie. */
export async function reauthAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireUser();
    if (!user.email) throw new AppError("SERVER_ERROR", "No email on this account.");
    const data = parseInput(reauthSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: data.password,
    });
    if (error) throw new AppError("UNAUTHENTICATED", "That password is incorrect.");

    const store = await cookies();
    store.set(REAUTH_COOKIE, new Date().toISOString(), {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie,
      path: "/",
      maxAge: REAUTH_WINDOW_MINUTES * 60,
    });
  });
}

/** AUTH-10 — Update the current user's profile. */
export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireUser();
    const data = parseInput(updateProfileSchema, input);
    const supabase = await createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        ...(data.display_name !== undefined ? { display_name: data.display_name } : {}),
        ...(data.username !== undefined ? { username: data.username } : {}),
      })
      .eq("id", user.id);
    if (error) {
      if (error.code === "23505") throw new AppError("CONFLICT", "That username is already taken.");
      throw new AppError("SERVER_ERROR", "Could not update your profile.");
    }
  });
}

/** AUTH-11 — Begin Google OAuth; returns the URL to redirect the browser to. */
export async function googleSignInAction(): Promise<ActionResult<{ url: string }>> {
  return actionGuard(async () => {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${publicEnv.siteUrl}/auth/callback` },
    });
    if (error || !data?.url) {
      throw new AppError("SERVER_ERROR", "Google sign-in is not available right now.");
    }
    return { url: data.url };
  });
}
