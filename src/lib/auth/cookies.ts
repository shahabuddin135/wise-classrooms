/** Short-lived cookie that carries a post-auth `next` path (e.g. an invite
 *  link) through a round-trip away from the app: the sign-up email, or Google.
 *  Written by the auth actions; read + cleared by /auth/confirm and
 *  /auth/callback. */
export const NEXT_COOKIE = "wp_next";

/** Set while a Google re-authentication is in flight: the id of the user who
 *  started it. /auth/callback opens the reauth window only when the Google
 *  account that comes back belongs to that same user. */
export const REAUTH_PENDING_COOKIE = "wp_reauth_uid";
