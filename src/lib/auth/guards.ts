import "server-only";
import { getUser, isGuest } from "./permissions";

/**
 * Page-level guards. Pages can't return typed errors, so these return a redirect
 * target the page then passes to next/navigation `redirect()`.
 */
export async function requireUserOrRedirect(
  next: string
): Promise<{ redirect?: string }> {
  const user = await getUser();
  if (!user) return { redirect: `/login?next=${encodeURIComponent(next)}` };
  return {};
}

export async function requireVerifiedOrRedirect(
  next = "/me"
): Promise<{ redirect?: string }> {
  const user = await getUser();
  if (!user) return { redirect: `/login?next=${encodeURIComponent(next)}` };
  if (!user.email_confirmed_at) return { redirect: "/verify" };
  return {};
}

/**
 * Like requireVerifiedOrRedirect, but a guest may pass (MEMORY D46): joining a
 * class and creating a first classroom are things guests are for.
 */
export async function requireParticipantOrRedirect(
  next = "/me"
): Promise<{ redirect?: string }> {
  const user = await getUser();
  if (!user) return { redirect: `/login?next=${encodeURIComponent(next)}` };
  if (isGuest(user)) return {};
  if (!user.email_confirmed_at) return { redirect: "/verify" };
  return {};
}
