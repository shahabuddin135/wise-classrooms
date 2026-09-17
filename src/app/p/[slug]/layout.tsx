import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getPortalBySlug, listMyPortals } from "@/lib/data/portals";
import { getProgress } from "@/lib/data/gamification";
import { publicAssetUrl } from "@/lib/storage-url";
import { assistantConfigured } from "@/lib/assistant/config";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { PortalSidebar, type SidebarPortal } from "@/components/shell/portal-sidebar";
import { AppTopbar } from "@/components/shell/app-topbar";
import { ScheduleLive } from "@/components/schedule/schedule-live";
import { SearchPalette } from "@/components/search/search-palette";
import { AssistantPanel } from "@/components/assistant/assistant-panel";
import { SectionTone } from "@/components/shell/section-tone";

type Props = { children: React.ReactNode; params: Promise<{ slug: string }> };

/**
 * Shell for everything inside one classroom: navigation rail, top bar, content.
 *
 * Every read here is request-cached (portal, membership, my portals, progress),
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

  const [mine, progress, cookieStore] = await Promise.all([
    listMyPortals(),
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

  const assistantEnabled = assistantConfigured();

  // The sidebar remembers open/collapsed in a cookie; reading it here means the
  // first paint already matches, with no layout jump.
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <PortalSidebar
        portal={toSidebar(portal)}
        access={{ isAdmin, isOwner, leaderboardVisible }}
        myPortals={mine.map(({ portal: p }) => toSidebar(p))}
        progress={progress ? { level: progress.level.level, totalXp: progress.totalXp, pct: Math.min(100, levelPct) } : null}
        roleLabel={role ? role.charAt(0).toUpperCase() + role.slice(1) : null}
      />
      <SidebarInset className="min-w-0">
        <AppTopbar
          signInNext={`/p/${slug}`}
          center={
            <div className="flex min-w-0 items-center gap-1.5">
              <SearchPalette portalId={portal.id} slug={slug} portalName={portal.name} />
              {/* The assistant is for members, and only once an API key is configured. */}
              {assistantEnabled && (activeMember || isAdmin) ? (
                <AssistantPanel portalId={portal.id} portalName={portal.name} isTeacher={isAdmin} />
              ) : null}
            </div>
          }
        />
        {/* Members get live schedule changes; visitors see them on their next visit. */}
        {activeMember || isAdmin ? <ScheduleLive portalId={portal.id} /> : null}
        <main id="portal-main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
          <SectionTone slug={portal.slug}>{children}</SectionTone>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
