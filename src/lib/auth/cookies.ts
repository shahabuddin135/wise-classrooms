/** Short-lived cookie that carries a post-verification `next` path (e.g. an
 *  invite link) through the sign-up email round-trip. Shared by the sign-up
 *  action (writes it) and the /auth/confirm route (reads + clears it). */
export const NEXT_COOKIE = "wp_next";
