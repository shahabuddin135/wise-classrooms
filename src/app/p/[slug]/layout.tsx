import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getPortalBySlug } from "@/lib/data/portals";
import { listClassOptions } from "@/lib/data/schedule";
import { getProgress } from "@/lib/data/gamification";
import { publicAssetUrl } from "@/lib/storage-url";
import { assistantConfigured } from "@/lib/assistant/config";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { PortalSidebar, type SidebarPortal } from "@/components/shell/portal-sidebar";
import { AppTopbar } from "@/components/shell/app-topbar";
import { ScheduleLive } from "@/components/schedule/schedule-live";
import { SearchPalette } from "@/components/search/search-palette";
import { NewContentMenu } from "@/components/content/content-sheet";
import { SectionTone } from "@/components/shell/section-tone";

type Props = { children: React.ReactNode; params: Promise<{ slug: string }> };

/**
 * Shell for everything inside one classroom: navigation rail, top bar, content.
 *
 * Teachers get "+ New" in the top bar on every classroom page; on a class's
 * own page it files new things under that class.
 *
 * Every read here is request-cached (portal, membership, classes, progress),
 * so the pages underneath can ask for the same things again at no extra cost —
 * a page never has to be handed data by its layout.
 */
export default async function PortalLayout({ children, params }: Props) {
  const { slug } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) notFound();

  const { portal, membership, isAdmin, isOwner } = view;
  const activeMember = membership.kind === "member" && membership.status === "active";
  const role = membership.kind === "member" ? membership.role : null;

  const [classes, progress, cookieStore] = await Promise.all([
    isAdmin ? listClassOptions(portal.id) : Promise.resolve([]),
    activeMember && role === "student" ? getProgress(portal.id) : Promise.resolve(null),
    cookies(),
  ]);

  const toSidebar = (p: { slug: string; name: string; icon_path: string | null; icon: string | null }): SidebarPortal => ({
    slug: p.slug,
    name: p.name,
    iconUrl: p.icon_path ? publicAssetUrl(p.icon_path) : null,
    emoji: p.icon,
  });

  const leaderboardVisible =
    portal.leaderboard_visibility === "everyone" ||
    (portal.leaderboard_visibility === "members" && activeMember);

  const levelPct = progress
    ? Math.round(
        (progress.level.xpIntoLevel / Math.max(1, progress.level.nextThreshold - progress.level.currentThreshold)) * 100
      )
    : 0;

  // The agent is for members, and only once an API key is configured.
  const assistant = assistantConfigured() && (activeMember || isAdmin);

  // The sidebar remembers open/collapsed in a cookie; reading it here means the
  // first paint already matches, with no layout jump.
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <PortalSidebar
        portal={toSidebar(portal)}
        access={{ isAdmin, isOwner, leaderboardVisible, assistant }}
        progress={progress ? { level: progress.level.level, totalXp: progress.totalXp, pct: Math.min(100, levelPct) } : null}
      />
      <SidebarInset className="min-w-0">
        <AppTopbar
          signInNext={`/p/${slug}`}
          center={<SearchPalette portalId={portal.id} slug={slug} portalName={portal.name} />}
          actions={isAdmin ? <NewContentMenu portalId={portal.id} classes={classes} followRoute className="h-9 px-3.5" /> : null}
        />
        {/* Members get live schedule changes; visitors see them on their next visit. */}
        {activeMember || isAdmin ? <ScheduleLive portalId={portal.id} /> : null}
        <main id="portal-main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
          <SectionTone slug={portal.slug}>{children}</SectionTone>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
