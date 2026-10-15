"use server";

import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { safeInternalPath } from "@/lib/safe-redirect";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { parseInput, guestStartSchema, saveAccountSchema, setPasswordSchema } from "@/lib/validation";
import { getUser, isGuest, requireUser } from "@/lib/auth/permissions";
import { rateLimitByIp, rateLimitByUser } from "@/lib/rate-limit";

/**
 * Guests (contract GUEST-01..03, MEMORY D46).
 *
 * A guest is a Supabase anonymous user. Saving the account later links an
 * email to the same user id, so every classroom, submission and XP point they
 * made stays exactly where it is. Nothing here moves data.
 */

// Supabase has its own limit on anonymous sign-ins (30 an hour per IP by
// default, raised in the dashboard). This one is ours, and generous: a whole
// class joining from one school network is the normal case, not abuse.
const GUESTS_PER_IP_PER_HOUR = 60;

/** How long after confirming the email a saved guest may set a password here. */
const PASSWORD_WINDOW_MS = 60 * 60 * 1000;

/** GUEST-01 — Start as a guest with just a name. */
export async function startGuestAction(input: unknown, next?: string): Promise<ActionResult<{ next: string }>> {
  return actionGuard(async () => {
    const data = parseInput(guestStartSchema, input);
    const destination = safeInternalPath(next, data.intent === "teach" ? "/classrooms/new" : "/me");

    // Already signed in (a guest or not): never swap an account for a new
    // guest. Carry on to where they were going.
    if (await getUser()) return { next: destination };

    await rateLimitByIp("guest", GUESTS_PER_IP_PER_HOUR, 3600);
    const supabase = await createClient();
    const { error } = await supabase.auth.signInAnonymously({
      options: { data: { display_name: data.display_name } },
    });
    if (error) {
      if (error.code === "anonymous_provider_disabled" || /anonymous sign-ins are disabled/i.test(error.message)) {
        throw new AppError(
          "CONFLICT",
          "Guest access isn't switched on for this site yet. Create a free account instead, it takes a minute."
        );
      }
      if (error.status === 429 || error.code === "over_request_rate_limit") {
        throw new AppError("RATE_LIMITED", "A lot of guests started from this network just now. Wait a few minutes, or create an account.");
      }
      throw new AppError("SERVER_ERROR", "Couldn't start a guest session. Please try again.");
    }
    return { next: destination };
  });
}

/**
 * GUEST-02 — Save the account: link an email to this same user id.
 *
 * Supabase sends a confirmation link; the account stays a guest until it is
 * opened, and becomes a saved account (same id, same rows) once it is.
 */
export async function saveAccountAction(input: unknown): Promise<ActionResult<{ email: string }>> {
  return actionGuard(async () => {
    const user = await requireUser();
    if (!isGuest(user)) throw new AppError("CONFLICT", "This account is already saved.");
    await rateLimitByUser("save_account", user.id, 5, 3600);
    await rateLimitByIp("save_account", 30, 3600);
    const data = parseInput(saveAccountSchema, input);

    const supabase = await createClient();
    const confirm = `${publicEnv.siteUrl}/auth/confirm?next=${encodeURIComponent("/settings/account?saved=1")}`;
    const { error } = await supabase.auth.updateUser({ email: data.email }, { emailRedirectTo: confirm });
    if (error) {
      if (error.code === "email_exists" || /already (been )?registered|already exists|already in use/i.test(error.message)) {
        throw new AppError(
          "CONFLICT",
          "That email already has an account. Sign in to it instead. This guest account stays on this device.",
          { email: ["That email already has an account."] }
        );
      }
      if (error.status === 429 || /rate limit/i.test(error.message)) {
        throw new AppError("RATE_LIMITED", "Too many emails were sent just now. Wait a few minutes and try again.");
      }
      throw new AppError("SERVER_ERROR", "Couldn't send the confirmation email. Please try again.");
    }
    return { email: data.email };
  });
}

/**
 * GUEST-03 — Choose a password, straight after saving.
 *
 * Only in the hour after the email was confirmed. Anyone else changing a
 * password uses the emailed reset link, as before; this is not a second way
 * round it.
 */
export async function setPasswordAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireUser();
    const confirmedAt = user.email_confirmed_at ? Date.parse(user.email_confirmed_at) : NaN;
    if (isGuest(user) || !user.email || !Number.isFinite(confirmedAt)) {
      throw new AppError("FORBIDDEN", "Confirm your email first, then choose a password.");
    }
    if (Date.now() - confirmedAt > PASSWORD_WINDOW_MS) {
      throw new AppError("FORBIDDEN", "Use “Change password” to get a reset link by email.");
    }
    await rateLimitByUser("set_password", user.id, 10, 3600);
    const data = parseInput(setPasswordSchema, input);

    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password: data.password });
    if (error) {
      if (error.code === "weak_password") {
        throw new AppError("VALIDATION_ERROR", "Choose a stronger password.", { password: ["Choose a stronger password."] });
      }
      if (error.code === "same_password") return;
      throw new AppError("SERVER_ERROR", "Couldn't set the password. Please try again.");
    }
  });
}
