import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, Star, Settings2 } from "lucide-react";
import { getPortalBySlug } from "@/lib/data/portals";
import { getProgress, getUserBadges } from "@/lib/data/gamification";
import { getPortalPokeBoard } from "@/lib/data/pokes";
import { getUser } from "@/lib/auth/permissions";
import { publicAssetUrl } from "@/lib/storage-url";
import { Button } from "@/components/ui/button";
import { TopBar } from "@/components/ui/top-bar";
import { Chip } from "@/components/ui/chip";
import { ProgressCard } from "@/components/portal/progress-card";
import { PortalSections } from "@/components/portal/portal-sections";
import { PokeBoard } from "@/components/portal/poke-board";
import { SectionNav } from "@/components/portal/section-nav";
import { ClassTour } from "@/components/portal/onboarding-tour";
import { JoinControls } from "./join-controls";
import { ShareButton } from "./share-button";
import { MemberActions } from "./member-actions";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) return { title: "Portal not found" };
  const robots = view.portal.visibility === "unlisted" ? { index: false } : undefined;
  return { title: view.portal.name, description: view.portal.description ?? undefined, robots };
}

export default async function PortalPage({ params }: Props) {
  const { slug } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) notFound();

  const { portal, membership, isAdmin } = view;
  const isActiveMember = membership.kind === "member" && membership.status === "active";
  const isSuspended = membership.kind === "member" && membership.status === "suspended";
  const role = membership.kind === "member" ? membership.role : null;
  const user = await getUser();
  const [progressData, pokeTeachers] = await Promise.all([
    isActiveMember
      ? Promise.all([getProgress(portal.id), getUserBadges(portal.id)])
      : Promise.resolve([null, []] as const),
    getPortalPokeBoard(portal.id),
  ]);
  const [progress, badges] = progressData;

  return (
    <>
      <TopBar
        brandHref="/me"
        right={
          <>
            <ShareButton />
            {isAdmin ? (
              <Button asChild size="sm" variant="tonal">
                <Link id="tour-manage" href={`/p/${portal.slug}/manage`}>
                  <Settings2 className="h-4 w-4" /> Manage
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {user && !isAdmin ? <ClassTour autoKey="wp-onboarded-class" /> : null}

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {portal.cover_path ? (
          <div className="mb-6 aspect-[4/1] w-full overflow-hidden rounded-2xl border bg-muted shadow-elev1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={publicAssetUrl(portal.cover_path)!} alt="" className="h-full w-full object-cover" />
          </div>
        ) : null}

        {/* Hero — the portal name dominates (brand hierarchy). */}
        <header id="home" className="mb-6 scroll-mt-28">
          <div className="flex items-start gap-4">
            <span
              className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary-soft text-3xl leading-none text-primary shadow-elev1"
              aria-hidden
            >
              {portal.icon_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={publicAssetUrl(portal.icon_path)!} alt="" className="h-full w-full object-cover" />
              ) : portal.icon ? (
                portal.icon
              ) : (
                <BookOpen className="h-8 w-8" />
              )}
            </span>
            <div className="min-w-0 pt-1">
              <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{portal.name}</h1>
              {portal.description ? (
                <p className="mt-1 text-pretty text-muted-foreground">{portal.description}</p>
              ) : null}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {isActiveMember ? (
              <>
                <Chip tone={role === "owner" ? "success" : role === "admin" ? "primary" : "neutral"} className="capitalize">
                  {role}
                </Chip>
                {progress ? (
                  <Chip tone="primary">
                    <Star className="h-3.5 w-3.5" aria-hidden /> Level {progress.level.level} · {progress.totalXp} XP
                  </Chip>
                ) : null}
              </>
            ) : isSuspended ? (
              <Chip tone="warning">Membership suspended</Chip>
            ) : (
              <JoinControls slug={portal.slug} joinMode={portal.join_mode} isAuthenticated={!!user} />
            )}
          </div>
        </header>

        {/* Mobile section nav */}
        <div className="lg:hidden">
          <SectionNav orientation="horizontal" />
        </div>

        {/* Responsive dashboard: sidebar nav on desktop, single column on mobile */}
        <div className="lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-8">
          <aside className="hidden lg:block">
            <div className="sticky top-20">
              <SectionNav orientation="vertical" />
            </div>
          </aside>
          <div className="min-w-0">
            {isActiveMember && progress ? (
              <div id="tour-progress">
                <ProgressCard progress={progress} badges={badges} />
              </div>
            ) : null}
            {pokeTeachers.length > 0 ? (
              <div className="mb-8">
                <PokeBoard portalId={portal.id} teachers={pokeTeachers} canPoke={isActiveMember} currentUserId={user?.id} />
              </div>
            ) : null}
            <div id="tour-portal-sections">
              <PortalSections portalId={portal.id} slug={portal.slug} isAdmin={isAdmin} />
            </div>
            {isActiveMember && role ? (
              <MemberActions portalId={portal.id} role={role} nameMode={portal.leaderboard_name_mode} />
            ) : null}
          </div>
        </div>
      </main>
    </>
  );
}
