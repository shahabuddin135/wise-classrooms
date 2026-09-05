import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, Star, Settings2, Users, Eye } from "lucide-react";
import { getPortalBySlug } from "@/lib/data/portals";
import { getProgress, getUserBadges } from "@/lib/data/gamification";
import { getPortalPokeBoard } from "@/lib/data/pokes";
import { getPortalStudents, getPortalMemberCount } from "@/lib/data/students";
import { getSchedule, toSessionViews } from "@/lib/data/schedule";
import { getUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { publicAssetUrl } from "@/lib/storage-url";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TopBar } from "@/components/ui/top-bar";
import { SiteFooter } from "@/components/ui/site-footer";
import { Chip } from "@/components/ui/chip";
import { ProgressCard } from "@/components/portal/progress-card";
import { PortalSections } from "@/components/portal/portal-sections";
import { PokeBoard } from "@/components/portal/poke-board";
import { StudentRoster } from "@/components/portal/student-roster";
import { SectionNav } from "@/components/portal/section-nav";
import { ClassTour, ClassTourButton } from "@/components/portal/onboarding-tour";
import { ClassCountdown } from "@/components/portal/class-countdown";
import { JoinControls } from "./join-controls";
import { ShareButton } from "./share-button";
import { MemberActions } from "./member-actions";

type Props = { params: Promise<{ slug: string }> };

function initial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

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

  const { portal, membership, isAdmin, isGhost } = view;
  const isActiveMember = membership.kind === "member" && membership.status === "active";
  const isSuspended = membership.kind === "member" && membership.status === "suspended";
  const role = membership.kind === "member" ? membership.role : null;
  const canPoke = isActiveMember && role === "student"; // teachers can't poke
  const user = await getUser();

  const [progressData, pokeTeachers, roster, memberCount, schedule] = await Promise.all([
    isActiveMember
      ? Promise.all([getProgress(portal.id), getUserBadges(portal.id)])
      : Promise.resolve([null, []] as const),
    getPortalPokeBoard(portal.id),
    isAdmin ? getPortalStudents(portal.id) : Promise.resolve(null),
    isAdmin ? Promise.resolve(0) : getPortalMemberCount(portal.id),
    getSchedule(portal.id, isGhost),
  ]);
  const [progress, badges] = progressData;

  // The schedule is fetched once and shared by the countdown at the top of the
  // page and the Classes section below it, so they can never disagree.
  const sessionViews = toSessionViews(schedule.sessions, schedule.settings);

  // Profile for the sidebar's "logged-in user" summary.
  let displayName = user?.email?.split("@")[0] ?? "";
  let userAvatar: string | null = null;
  if (user) {
    const supabase = await createClient();
    const { data: prof } = await supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle<{ display_name: string; avatar_url: string | null }>();
    if (prof?.display_name) displayName = prof.display_name;
    userAvatar = prof?.avatar_url ? publicAssetUrl(prof.avatar_url) : null;
  }

  const coverUrl = portal.cover_path ? publicAssetUrl(portal.cover_path) : null;
  const iconUrl = portal.icon_path ? publicAssetUrl(portal.icon_path) : null;
  const hasPoke = pokeTeachers.length > 0;

  const PortalLogo = ({ className }: { className?: string }) => (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary-soft leading-none text-primary shadow-elev1",
        className
      )}
      aria-hidden
    >
      {iconUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={iconUrl} alt="" className="h-full w-full object-cover" />
      ) : portal.icon ? (
        <span>{portal.icon}</span>
      ) : (
        <BookOpen className="h-1/2 w-1/2" />
      )}
    </span>
  );

  return (
    <>
      <TopBar
        wide
        brandHref="/me"
        right={
          <>
            <ClassTourButton className="hidden sm:inline-flex" />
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

      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6">
        <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-6 lg:py-6">
          {/* ---- Desktop sidebar ---- */}
          <aside className="hidden lg:block">
            <nav
              aria-label="Class"
              className="sticky top-20 flex max-h-[calc(100dvh-6rem)] flex-col rounded-2xl border bg-card p-3"
            >
              <Link
                href="#home"
                className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-muted"
              >
                <PortalLogo className="h-9 w-9 rounded-lg text-lg" />
                <span className="min-w-0 truncate text-sm font-semibold">{portal.name}</span>
              </Link>

              <div className="my-2 border-t" />

              <div className="flex-1 overflow-y-auto">
                <SectionNav orientation="vertical" />
              </div>

              {user ? (
                <div className="mt-2 flex items-center gap-2.5 border-t pt-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {userAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={userAvatar} alt="" className="h-full w-full object-cover" />
                    ) : (
                      initial(displayName)
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{displayName}</p>
                    {role ? (
                      <p className="truncate text-xs capitalize text-muted-foreground">{role}</p>
                    ) : (
                      <p className="truncate text-xs text-muted-foreground">Visitor</p>
                    )}
                  </div>
                </div>
              ) : null}
            </nav>
          </aside>

          {/* ---- Main classroom content ---- */}
          <div className="min-w-0 py-6 lg:py-0">
            {isGhost ? (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm font-medium text-warning">
                <Eye className="h-4 w-4 shrink-0" aria-hidden />
                Developer ghost view — read-only. You are not a member and don&apos;t appear in this class.
              </div>
            ) : null}
            {coverUrl ? (
              <div className="overflow-hidden rounded-2xl border bg-muted shadow-elev1 sm:rounded-[20px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverUrl}
                  alt=""
                  className="h-[130px] w-full object-cover object-center sm:h-[210px] lg:h-[230px]"
                />
              </div>
            ) : null}

            {/* Portal identity */}
            <header id="home" className={cn("scroll-mt-28", coverUrl ? "mt-4" : "")}>
              <div className="flex items-start gap-3 sm:gap-4">
                <PortalLogo className="h-14 w-14 text-2xl sm:h-16 sm:w-16 sm:text-3xl lg:h-[72px] lg:w-[72px]" />
                <div className="min-w-0 pt-0.5">
                  <h1 className="text-balance text-[clamp(1.375rem,2.2vw,2.125rem)] font-bold leading-tight tracking-tight">
                    {portal.name}
                  </h1>
                  {portal.description ? (
                    <p className="mt-1 text-pretty text-sm text-muted-foreground sm:text-[15px]">
                      {portal.description}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {isActiveMember ? (
                  <>
                    <Chip
                      tone={role === "owner" ? "success" : role === "admin" ? "primary" : "neutral"}
                      className="capitalize"
                    >
                      {role}
                    </Chip>
                    {progress ? (
                      <Chip tone="primary">
                        <Star className="h-3.5 w-3.5" aria-hidden /> Level {progress.level.level} ·{" "}
                        {progress.totalXp} XP
                      </Chip>
                    ) : null}
                  </>
                ) : isSuspended ? (
                  <Chip tone="warning">Membership suspended</Chip>
                ) : (
                  <JoinControls slug={portal.slug} joinMode={portal.join_mode} isAuthenticated={!!user} />
                )}
              </div>

              {isAdmin && roster ? (
                <div className="mt-3">
                  <StudentRoster roster={roster} />
                </div>
              ) : memberCount > 0 ? (
                <div className="mt-3">
                  <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm shadow-sm">
                    <Users className="h-4 w-4 text-muted-foreground" aria-hidden />
                    <span className="font-semibold">{memberCount}</span>
                    <span className="text-muted-foreground">{memberCount === 1 ? "member" : "members"}</span>
                  </span>
                </div>
              ) : null}
            </header>

            {/* Next class. The most time-critical thing on the page, so it sits
                directly under the identity block — above the nav, above progress,
                above everything. "When is class and what's the link" is the
                question people actually open this page to answer. */}
            {sessionViews.length > 0 || isAdmin ? (
              <div id="tour-next-class" className="mt-4">
                <ClassCountdown
                  sessions={sessionViews}
                  joinLeadMinutes={schedule.settings.joinLeadMinutes}
                  timezoneLabel={schedule.settings.timezone}
                  manageHref={`/p/${portal.slug}/manage`}
                  isAdmin={isAdmin}
                />
              </div>
            ) : null}

            {/* Mobile / tablet section navigation */}
            <div className="lg:hidden">
              <SectionNav orientation="horizontal" />
            </div>

            {/* Summary row: progress + (desktop) teacher poke */}
            {progress || hasPoke ? (
              <div
                className={cn(
                  "mt-4",
                  progress && hasPoke
                    ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]"
                    : ""
                )}
              >
                {progress ? (
                  <div id="tour-progress">
                    <ProgressCard progress={progress} badges={badges} />
                  </div>
                ) : null}
                {hasPoke ? (
                  <div className="hidden lg:block">
                    <PokeBoard
                      portalId={portal.id}
                      teachers={pokeTeachers}
                      canPoke={canPoke}
                      currentUserId={user?.id}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Classroom sections (announcements → leaderboard) */}
            <div id="tour-portal-sections" className="mt-4 sm:mt-5">
              <PortalSections
                portalId={portal.id}
                slug={portal.slug}
                isAdmin={isAdmin}
                ghost={isGhost}
                schedule={{
                  sessions: sessionViews,
                  joinLeadMinutes: schedule.settings.joinLeadMinutes,
                }}
              />
            </div>

            {/* Teacher poke on mobile — after the classroom content */}
            {hasPoke ? (
              <div className="mt-4 sm:mt-5 lg:hidden">
                <PokeBoard
                  portalId={portal.id}
                  teachers={pokeTeachers}
                  canPoke={canPoke}
                  currentUserId={user?.id}
                  collapsibleAfter={3}
                />
              </div>
            ) : null}

            {isActiveMember && role ? (
              <div className="mt-4 sm:mt-5">
                <MemberActions
                  portalId={portal.id}
                  role={role}
                  nameMode={portal.leaderboard_name_mode}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <SiteFooter />
    </>
  );
}
