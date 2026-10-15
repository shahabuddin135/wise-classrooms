import "server-only";
import { notFound } from "next/navigation";
import { getPortalBySlug, type PortalView } from "@/lib/data/portals";
import { getUser } from "@/lib/auth/permissions";
import { portalHref } from "@/lib/portal-nav";
import type { Crumb } from "@/components/shell/page-header";

export type PortalContext = PortalView & {
  slug: string;
  userId: string | null;
  activeMember: boolean;
  role: "owner" | "admin" | "student" | null;
  /** Can see the leaderboard (owner setting + membership). */
  leaderboardVisible: boolean;
  /** Breadcrumb trail up to and including the portal itself. */
  crumbs: (current?: Crumb[]) => Crumb[];
};

/**
 * Resolve the portal and the viewer's standing in it for a page.
 *
 * Built on request-cached reads, so the layout and the page share one lookup.
 * `notFound()` covers both a missing portal and one the viewer may not see —
 * RLS hides private portals from non-members, and we deliberately don't
 * distinguish the two (that would confirm a private portal exists).
 */
export async function portalContext(slug: string): Promise<PortalContext> {
  const [view, user] = await Promise.all([getPortalBySlug(slug), getUser()]);
  if (!view) notFound();

  const activeMember = view.membership.kind === "member" && view.membership.status === "active";
  const role = view.membership.kind === "member" ? view.membership.role : null;
  const leaderboardVisible =
    view.isAdmin ||
    view.portal.leaderboard_visibility === "everyone" ||
    (view.portal.leaderboard_visibility === "members" && activeMember);

  return {
    ...view,
    slug,
    userId: user?.id ?? null,
    activeMember,
    role,
    leaderboardVisible,
    crumbs: (current = []) => [
      { label: "Classrooms", href: "/me" },
      { label: view.portal.name, href: current.length ? portalHref(slug) : undefined },
      ...current,
    ],
  };
}
