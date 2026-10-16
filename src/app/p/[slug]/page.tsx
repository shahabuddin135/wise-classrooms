import type { Metadata } from "next";
import Link from "next/link";
import { Eye } from "@/components/icons";
import { SECTION_ICON } from "@/components/ui/tone";
import { getPortalBySlug, listMyPortals } from "@/lib/data/portals";
import { getPortalMemberCount } from "@/lib/data/students";
import { getSchedule, toSessionViews } from "@/lib/data/schedule";
import { pageAssignments, reviewQueueCount } from "@/lib/data/assignments";
import { getAnnouncementSummary, getMemberSummary, getRecentActivity, getSubmissionTallies } from "@/lib/data/dashboard";
import { publicAssetUrl } from "@/lib/storage-url";
import { assistantConfigured } from "@/lib/assistant/config";
import { portalHref } from "@/lib/portal-nav";
import { annotateSchedule } from "@/lib/class-schedule";
import { SectionTiles, type SectionTile } from "@/components/dashboard/section-tiles";
import { NextClassCard } from "@/components/dashboard/next-class-card";
import { DueSoonCard } from "@/components/dashboard/due-soon-card";
import { MembersCard } from "@/components/dashboard/members-card";
import { ActivityCard } from "@/components/dashboard/activity-card";
import { JourneyCard } from "@/components/dashboard/journey-card";
import { ClassroomSwitcher } from "@/components/shell/classroom-switcher";
import { LogoDots } from "@/components/dashboard/logo-dots";
import { AutoTour } from "@/components/portal/onboarding-tour";
import { JoinControls } from "./join-controls";
import { ShareButton } from "./share-button";
import { ClassroomMoreMenu } from "./member-actions";
import { portalContext } from "./portal-context";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) return { title: "Classroom not found" };
  const robots = view.portal.visibility === "unlisted" ? { index: false } : undefined;
  return { title: view.portal.name, description: view.portal.description ?? undefined, robots };
}

const ROLE_LABEL = { owner: "Owner", admin: "Teacher", student: "Student" } as const;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The classroom overview: the way into the classroom's four main places as big
 * blue tiles, the next class and what is due beside them, and underneath, who
 * is in the class, what happened lately, and the headcount. Everything else
 * lives on its own page; this one stays the same size however much the class
 * accumulates.
 */
export default async function PortalOverviewPage({ params }: Props) {
  const { slug } = await params;
  const ctx = await portalContext(slug);
  const { portal, isAdmin, isGhost, activeMember, role } = ctx;
  const serverNow = Date.now();
  const isStudent = activeMember && role === "student";
  const insider = activeMember || isAdmin || isGhost;

  const [schedule, assignments, announcements, toReview, summary, memberCount, activity, mine] = await Promise.all([
    getSchedule(portal.id, isGhost),
    pageAssignments(portal.id, { ghost: isGhost, pageSize: 50 }),
    getAnnouncementSummary(portal.id, isGhost),
    isAdmin && !isGhost ? reviewQueueCount(portal.id) : Promise.resolve(0),
    insider
      ? getMemberSummary(portal.id, { nameMode: portal.leaderboard_name_mode, viewerId: ctx.userId, fullNames: isAdmin, ghost: isGhost })
      : Promise.resolve(null),
    getPortalMemberCount(portal.id),
    insider ? getRecentActivity(portal.id, { slug, isAdmin, ghost: isGhost, viewerId: ctx.userId }) : Promise.resolve([]),
    ctx.userId ? listMyPortals() : Promise.resolve([]),
  ]);

  const sessions = toSessionViews(schedule.sessions, schedule.settings);
  const annotated = annotateSchedule(sessions, serverNow);
  const classTotal = annotated.filter((s) => s.phase !== "cancelled").length;
  const classesHeld = annotated.filter((s) => s.phase === "done").length;
  const students = summary?.students ?? memberCount;

  // Due soon: upcoming deadlines first, then undated work, then anything overdue.
  const dueSoon = [...assignments.items]
    .filter((x) => x.assignment.status === "published" || x.assignment.status === "closed")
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
    .slice(0, 3);
  const tallies = isAdmin && !isGhost ? await getSubmissionTallies(portal.id, dueSoon.map((x) => x.assignment.id)) : new Map();

  const assistant = assistantConfigured() && (activeMember || isAdmin);
  const leaderboardVisible =
    portal.leaderboard_visibility === "everyone" || (portal.leaderboard_visibility === "members" && activeMember);

  // A student's own to-do count, from the assignments loaded above.
  const open = assignments.items.filter((x) => x.assignment.status === "published");
  const todo = open.filter((x) => !x.mySubmissionStatus || x.mySubmissionStatus === "draft").length;
  const sentBack = open.filter((x) => x.mySubmissionStatus === "needs_changes").length;

  const tiles: SectionTile[] = [
    {
      key: "classes",
      title: "Classes",
      subtitle:
        classTotal === 0
          ? isAdmin
            ? "Schedule your first class"
            : "No classes scheduled yet"
          : `${plural(classTotal, "class", "classes")} · ${classesHeld} held`,
      href: portalHref(slug, "classes"),
      icon: SECTION_ICON.classes,
      mark: "C",
    },
    {
      key: "assignments",
      title: "Assignments",
      subtitle: isAdmin
        ? `${plural(assignments.total, "assignment")} · ${toReview} to review`
        : isStudent && (todo > 0 || sentBack > 0)
          ? [todo > 0 ? `${todo} to do` : null, sentBack > 0 ? `${sentBack} sent back` : null].filter(Boolean).join(" · ")
          : assignments.total > 0
            ? isStudent
              ? "All caught up"
              : plural(assignments.total, "assignment")
            : "Nothing set yet",
      href: portalHref(slug, "assignments"),
      icon: SECTION_ICON.assignments,
      mark: "A",
    },
    {
      key: "announcements",
      title: "Announcements",
      subtitle: announcements.latest ? `Latest: ${announcements.latest}` : "Keep everyone in the loop",
      href: portalHref(slug, "announcements"),
      icon: SECTION_ICON.announcements,
      mark: "N",
    },
    assistant
      ? {
          key: "agent",
          title: "AI Agent",
          subtitle: isAdmin ? "Get help with repetitive work" : "Ask about the course, get hints",
          href: portalHref(slug, "agent"),
          icon: SECTION_ICON.agent,
          mark: "✱",
        }
      : {
          key: "course",
          title: "Course",
          subtitle: "Modules, lessons and quizzes",
          href: portalHref(slug, "course"),
          icon: SECTION_ICON.course,
          mark: "§",
        },
  ];

  const meta = [
    isGhost ? "Developer view" : role ? ROLE_LABEL[role] : "Visitor",
    plural(students, "student"),
    classTotal > 0 ? `${classesHeld} of ${plural(classTotal, "class", "classes")} held` : null,
  ].filter(Boolean);

  const switcher = mine.map(({ portal: p }) => ({
    slug: p.slug,
    name: p.name,
    iconUrl: p.icon_path ? publicAssetUrl(p.icon_path) : null,
    emoji: p.icon,
  }));

  return (
    <>
      {isAdmin && !isGhost ? <AutoTour kind="teacher" storageKey="wp-tour-teacher-v4" /> : null}
      {isStudent ? <AutoTour kind="student" storageKey="wp-tour-student-v4" /> : null}

      <header className="mb-6 flex flex-col gap-4 sm:mb-7 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
        <div className="min-w-0">
          <Link
            href="/me"
            className="inline-flex items-center gap-2 text-[12px] font-semibold tracking-[0.14em] text-muted-foreground uppercase hover:text-foreground"
          >
            <LogoDots />
            Classrooms
          </Link>
          {/* Inline, so on a phone the chevron follows the title's last word when it wraps. */}
          <div className="mt-1.5 min-w-0 font-display text-[34px] leading-[1.15] break-words sm:text-[48px] lg:text-[56px]">
            <h1 className="inline font-light tracking-[0.005em]">{portal.name}</h1>
            {switcher.length > 0 ? <ClassroomSwitcher current={slug} mine={switcher} className="ml-1 align-middle" /> : null}
          </div>
          {portal.description ? (
            <p className="mt-1.5 line-clamp-2 max-w-2xl text-[15px] text-foreground/75">{portal.description}</p>
          ) : null}
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] text-muted-foreground">
            {meta.map((m, i) => (
              <span key={m} className="inline-flex items-center gap-2.5">
                {i > 0 ? <span aria-hidden>·</span> : null}
                {m}
              </span>
            ))}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:pt-8">
          <ShareButton className="h-10 px-4" />
          <ClassroomMoreMenu
            portalId={portal.id}
            slug={slug}
            role={activeMember ? role : null}
            nameMode={portal.leaderboard_name_mode}
            isAdmin={isAdmin}
          />
          {!activeMember && !isGhost ? <JoinControls slug={slug} joinMode={portal.join_mode} isAuthenticated={!!ctx.userId} /> : null}
        </div>
      </header>

      {isGhost ? (
        <p className="mb-5 flex items-center gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-[13px] font-medium text-warning">
          <Eye className="size-4 shrink-0" aria-hidden />
          Developer view, read-only. You aren&apos;t a member and don&apos;t appear in this class.
        </p>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <SectionTiles tiles={tiles} className="xl:h-full xl:grid-rows-2" />
        <div className="grid min-w-0 content-start gap-5 md:grid-cols-2 xl:flex xl:flex-col">
          <NextClassCard
            sessions={sessions}
            serverNow={serverNow}
            joinLeadMinutes={schedule.settings.joinLeadMinutes}
            sourceTimeZone={schedule.settings.timezone}
            classesHref={portalHref(slug, "classes")}
            students={students}
            isAdmin={isAdmin}
          />
          <DueSoonCard
            items={dueSoon}
            tallies={tallies}
            students={students}
            isAdmin={isAdmin && !isGhost}
            assignmentsHref={portalHref(slug, "assignments")}
            base={portalHref(slug)}
            sourceTimeZone={schedule.settings.timezone}
            serverNow={serverNow}
          />
        </div>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <MembersCard summary={summary} total={memberCount} membersHref={isAdmin ? portalHref(slug, "members") : null} />
        {insider ? <ActivityCard items={activity} isAdmin={isAdmin} /> : null}
        <JourneyCard
          className={insider ? "md:col-span-2 xl:col-span-1" : undefined}
          count={summary ? summary.students + summary.teachers : memberCount}
          href={isAdmin ? portalHref(slug, "members") : leaderboardVisible ? portalHref(slug, "leaderboard") : portalHref(slug, "classes")}
        />
      </div>
    </>
  );
}
