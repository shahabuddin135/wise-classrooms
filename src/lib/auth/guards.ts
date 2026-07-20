import "server-only";
import { getUser } from "./permissions";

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
