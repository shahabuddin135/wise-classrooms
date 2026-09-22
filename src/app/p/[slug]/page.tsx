import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Eye, Inbox, Star, Users, ClipboardList, Award, Megaphone, Film, Trophy } from "@/components/icons";
import { ToneIcon } from "@/components/ui/tone";
import { KIND_TONE, SECTION_TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import { getPortalBySlug } from "@/lib/data/portals";
import { getProgress, getUserBadges } from "@/lib/data/gamification";
import { getPortalPokeBoard } from "@/lib/data/pokes";
import { getPortalMemberCount } from "@/lib/data/students";
import { getSchedule, toSessionViews, listClassOptions } from "@/lib/data/schedule";
import { pageAssignments, reviewQueueCount } from "@/lib/data/assignments";
import { pageAnnouncements, pageMedia } from "@/lib/data/content";
import { publicAssetUrl } from "@/lib/storage-url";
import { portalHref } from "@/lib/portal-nav";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { ClassCountdown } from "@/components/portal/class-countdown";
import { PokeBoard } from "@/components/portal/poke-board";
import { AssignmentList } from "@/components/content/assignment-list";
import { AnnouncementList } from "@/components/content/announcement-list";
import { MediaGrid } from "@/components/content/library-grid";
import { NewContentMenu } from "@/components/content/content-sheet";
import { AutoTour, TourButton } from "@/components/portal/onboarding-tour";
import { JoinControls } from "./join-controls";
import { ShareButton } from "./share-button";
import { MemberActions } from "./member-actions";
import { portalContext } from "./portal-context";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) return { title: "Classroom not found" };
  const robots = view.portal.visibility === "unlisted" ? { index: false } : undefined;
  return { title: view.portal.name, description: view.portal.description ?? undefined, robots };
}

function ViewAll({ href, label = "View all" }: { href: string; label?: string }) {
  return (
    <Button asChild variant="ghost" size="xs" className="font-medium text-tone hover:bg-tone-soft hover:text-tone">
      <Link href={href}>
        {label} <ArrowRight aria-hidden />
      </Link>
    </Button>
  );
}

/**
 * The classroom overview: what's happening now, what's due, what's new.
 *
 * It used to be one long page stacking every section in full. Now each section
 * has its own page, and this one shows only the top of each — so the most
 * time-sensitive things (the next class, work that's due) are visible without
 * scrolling on a phone, and the page stays the same size however much content
 * the class accumulates.
 */
export default async function PortalOverviewPage({ params }: Props) {
  const { slug } = await params;
  const ctx = await portalContext(slug);
  const { portal, isAdmin, isGhost, activeMember, role } = ctx;
  const serverNow = Date.now();
  const isStudent = activeMember && role === "student";

  const [schedule, classes, assignments, announcements, media, pokeTeachers, progressData, adminStats] =
    await Promise.all([
      getSchedule(portal.id, isGhost),
      listClassOptions(portal.id),
      pageAssignments(portal.id, { ghost: isGhost, pageSize: 12 }),
      pageAnnouncements(portal.id, { ghost: isGhost, pageSize: 3 }),
      pageMedia(portal.id, { ghost: isGhost, pageSize: 3 }),
      getPortalPokeBoard(portal.id),
      isStudent ? Promise.all([getProgress(portal.id), getUserBadges(portal.id)]) : Promise.resolve(null),
      isAdmin ? Promise.all([reviewQueueCount(portal.id), getPortalMemberCount(portal.id)]) : Promise.resolve(null),
    ]);

  const sessions = toSessionViews(schedule.sessions, schedule.settings);

  // "Due soon": upcoming deadlines first, then undated work, then anything overdue.
  const dueSoon = [...assignments.items]
    .sort((a, b) => {
      const rank = (x: typeof a) => {
        const due = x.assignment.due_at ? Date.parse(x.assignment.due_at) : null;
        if (due === null) return [1, -Date.parse(x.assignment.created_at)];
        return due >= serverNow ? [0, due] : [2, -due];
      };
      const [ra, ka] = rank(a);
      const [rb, kb] = rank(b);
      return ra! - rb! || ka! - kb!;
    })
    .slice(0, 5);

  const coverUrl = portal.cover_path ? publicAssetUrl(portal.cover_path) : null;
  const [progress, badges] = progressData ?? [null, []];

  return (
    <>
      {isAdmin && !isGhost ? <AutoTour kind="teacher" storageKey="wp-tour-teacher-v3" /> : null}
      {isStudent ? <AutoTour kind="student" storageKey="wp-tour-student-v3" /> : null}

      <PageHeader
        crumbs={ctx.crumbs()}
        section="overview"
        title={portal.name}
        description={portal.description}
        actions={
          <>
            {isAdmin || isStudent ? <TourButton kind={isAdmin ? "teacher" : "student"} className="text-muted-foreground" /> : null}
            <ShareButton />
            {isAdmin ? <NewContentMenu portalId={portal.id} classes={classes} /> : null}
            {!activeMember && !isGhost ? (
              <JoinControls slug={slug} joinMode={portal.join_mode} isAuthenticated={!!ctx.userId} />
            ) : null}
          </>
        }
      />

      {isGhost ? (
        <p className="mb-4 flex items-center gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-[13px] font-medium text-warning">
          <Eye className="size-4 shrink-0" aria-hidden />
          Developer view — read-only. You aren&apos;t a member and don&apos;t appear in this class.
        </p>
      ) : null}

      {coverUrl ? (
        <div className="mb-5 overflow-hidden rounded-lg border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverUrl} alt="" className="h-28 w-full object-cover sm:h-36 lg:h-44" />
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <div data-tour="next-class">
            <ClassCountdown
              serverNow={serverNow}
              sessions={sessions}
              joinLeadMinutes={schedule.settings.joinLeadMinutes}
              sourceTimeZone={schedule.settings.timezone}
              classesHref={portalHref(slug, "classes")}
              manageHref={portalHref(slug, "classes")}
              isAdmin={isAdmin}
            />
          </div>

          <div data-tour="due-soon">
            <Panel
              title="Due soon"
              tone={SECTION_TONE.assignments}
              icon={ClipboardList}
              description={isAdmin ? "Upcoming deadlines across the class" : isStudent ? "Your work, soonest first" : "Upcoming deadlines"}
              actions={<ViewAll href={portalHref(slug, "assignments")} />}
              bodyClassName="p-0 [&>ul]:rounded-none [&>ul]:border-0"
            >
              <AssignmentList
                portalId={portal.id}
                slug={slug}
                items={dueSoon}
                isAdmin={isAdmin}
                classes={classes}
                serverNow={serverNow}
              />
            </Panel>
          </div>

          {/* An empty media panel is a prompt for teachers, but just noise for students. */}
          {media.items.length > 0 || isAdmin ? (
            <Panel
              title="Latest media"
              tone={SECTION_TONE.media}
              icon={Film}
              description="Recordings, videos and images"
              actions={<ViewAll href={portalHref(slug, "media")} />}
            >
              <MediaGrid portalId={portal.id} slug={slug} items={media.items} isAdmin={isAdmin} classes={classes} />
            </Panel>
          ) : null}
        </div>

        <div className="min-w-0 space-y-4">
          {progress ? (
            <Panel
              title="Your progress"
              tone={SECTION_TONE.leaderboard}
              icon={Trophy}
              actions={<ViewAll href={portalHref(slug, "leaderboard")} label="Leaderboard" />}
            >
              <div data-tour="progress" className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2.5">
                    <ToneIcon icon={Star} tone={SECTION_TONE.leaderboard} size="lg" solid />
                    <span>
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-tone">Level</span>
                      <span className="tabular block text-2xl font-bold leading-none">{progress.level.level}</span>
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="tabular block text-lg font-semibold text-tone">{progress.totalXp}</span>
                    <span className="block text-[11px] text-muted-foreground">total XP</span>
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-tone-soft ring-1 ring-tone-line/60 ring-inset">
                  <div
                    className="h-full rounded-full bg-tone-fill"
                    style={{
                      width: `${Math.min(100, Math.round((progress.level.xpIntoLevel / Math.max(1, progress.level.nextThreshold - progress.level.currentThreshold)) * 100))}%`,
                    }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {progress.level.xpForNext} XP to level {progress.level.level + 1}
                </p>
                <p className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                  <Award className="size-4 text-tone" aria-hidden />
                  {badges.length} badge{badges.length === 1 ? "" : "s"} earned
                </p>
              </div>
            </Panel>
          ) : null}

          {adminStats ? (
            <Panel title="At a glance">
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    label: "To review",
                    value: adminStats[0],
                    icon: Inbox,
                    tone: adminStats[0] > 0 ? "tone-warning" : KIND_TONE.assignment,
                    href: portalHref(slug, "assignments"),
                    wide: false,
                  },
                  { label: "Members", value: adminStats[1], icon: Users, tone: KIND_TONE.member, href: portalHref(slug, "members"), wide: false },
                  {
                    label: "Assignments",
                    value: assignments.total,
                    icon: ClipboardList,
                    tone: KIND_TONE.assignment,
                    href: portalHref(slug, "assignments"),
                    wide: true,
                  },
                ].map((stat) => (
                  <Link
                    key={stat.label}
                    href={stat.href}
                    className={cn(
                      stat.tone,
                      "group/stat flex items-center gap-3 rounded-md border border-tone-line/70 bg-tone-soft/40 p-3 transition-colors hover:bg-tone-soft",
                      stat.wide && "col-span-2"
                    )}
                  >
                    <ToneIcon icon={stat.icon} tone={stat.tone} size="md" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-muted-foreground">{stat.label}</span>
                      <span className="tabular block text-xl font-bold leading-tight text-tone">{stat.value}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </Panel>
          ) : null}

          <Panel
            title="Announcements"
            tone={SECTION_TONE.announcements}
            icon={Megaphone}
            actions={<ViewAll href={portalHref(slug, "announcements")} />}
            bodyClassName="p-0"
          >
            <AnnouncementList portalId={portal.id} items={announcements.items} isAdmin={isAdmin} compact />
          </Panel>

          {pokeTeachers.length > 0 ? (
            <PokeBoard
              portalId={portal.id}
              teachers={pokeTeachers}
              canPoke={isStudent}
              currentUserId={ctx.userId ?? undefined}
              collapsibleAfter={3}
              hint={!activeMember && !isGhost ? "Join this class to poke your teacher." : null}
            />
          ) : null}
        </div>
      </div>

      {activeMember && role ? (
        <MemberActions portalId={portal.id} role={role} nameMode={portal.leaderboard_name_mode} />
      ) : null}
    </>
  );
}
