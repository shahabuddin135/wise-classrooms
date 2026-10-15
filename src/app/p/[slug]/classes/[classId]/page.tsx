import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getClassWithContent, getSchedule, toSessionViews, listClassOptions } from "@/lib/data/schedule";
import { portalHref } from "@/lib/portal-nav";
import { RecordVisit } from "@/components/portal/recent-visits";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { ClassCountdown } from "@/components/portal/class-countdown";
import { AssignmentList } from "@/components/content/assignment-list";
import { MediaGrid, ResourceGrid } from "@/components/content/library-grid";
import { NewContentMenu } from "@/components/content/content-sheet";
import { ClassRowMenu } from "@/components/schedule/schedule-manager";
import { portalContext } from "../../portal-context";
import { CalendarClock, ClipboardList, Film, FolderOpen, Users } from "@/components/icons";
import { KIND_TONE, SECTION_TONE } from "@/lib/ui/tones";
import { getClassRegister } from "@/lib/data/attendance";
import { checkInWindow } from "@/lib/attendance-window";
import { AttendanceEmpty, CheckInCard, RegisterPanel } from "@/components/schedule/attendance-panel";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceSource, AttendanceStatus } from "@/lib/supabase/database.types";

type Props = { params: Promise<{ slug: string; classId: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, classId } = await params;
  if (!UUID.test(classId)) return { title: "Class" };
  const ctx = await portalContext(slug);
  const data = await getClassWithContent(ctx.portal.id, classId, ctx.isGhost);
  return { title: data?.session.title ?? "Class" };
}

/**
 * One class, and everything that belongs to it: the countdown and join link
 * for that session, then its assignments, resources and recordings. Content is
 * attached to a class from any list's "Move to class" menu, or created here
 * directly with the class preselected.
 */
export default async function ClassPage({ params }: Props) {
  const { slug, classId } = await params;
  if (!UUID.test(classId)) notFound();
  const ctx = await portalContext(slug);
  const serverNow = Date.now();

  const [data, schedule, classes] = await Promise.all([
    getClassWithContent(ctx.portal.id, classId, ctx.isGhost),
    getSchedule(ctx.portal.id, ctx.isGhost),
    listClassOptions(ctx.portal.id),
  ]);
  // A class id from another portal resolves to nothing here, not to that class.
  if (!data) notFound();

  const { session, settings, assignments, resources, media } = data;
  const sessions = toSessionViews(schedule.sessions, schedule.settings);

  // Attendance: the teacher gets the register, a student gets their own row.
  const isStudent = ctx.activeMember && ctx.role === "student";
  const [register, myMark] = await Promise.all([
    ctx.isAdmin && !ctx.isGhost ? getClassRegister(ctx.portal.id, session.id) : Promise.resolve(null),
    isStudent ? myAttendanceMark(session.id) : Promise.resolve({ mark: null, available: true }),
  ]);
  const window = checkInWindow(session, serverNow);
  const installed = ctx.isAdmin ? register !== null : myMark.available;
  const showAttendance =
    (ctx.isAdmin && !ctx.isGhost) || (isStudent && installed && session.status !== "cancelled" && window.state !== "early");
  const empty = assignments.length === 0 && resources.length === 0 && media.length === 0;

  return (
    <>
      <RecordVisit portalId={ctx.portal.id} href={`/p/${slug}/classes/${session.id}`} title={session.title} subtitle={session.topic ?? "Class"} />
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Classes", href: portalHref(slug, "classes") }, { label: session.title }])}
        title={session.title}
        description={session.topic}
        icon={CalendarClock}
        tone={KIND_TONE.class}
        eyebrow="Class"
        actions={
          ctx.isAdmin ? (
            <>
              <NewContentMenu portalId={ctx.portal.id} classes={classes} defaultClassId={session.id} />
              <ClassRowMenu
                portalId={ctx.portal.id}
                session={sessions.find((x) => x.id === session.id)!}
                settings={{ timezone: settings.timezone, joinLeadMinutes: settings.joinLeadMinutes, defaultMeetUrl: settings.defaultMeetUrl }}
                afterDeleteHref={portalHref(slug, "classes")}
              />
            </>
          ) : null
        }
      />

      <div className="space-y-4">
        <ClassCountdown
          serverNow={serverNow}
          sessions={sessions}
          classId={session.id}
          joinLeadMinutes={settings.joinLeadMinutes}
          sourceTimeZone={settings.timezone}
          isAdmin={ctx.isAdmin}
        />

        {showAttendance ? (
          <Panel
            title="Attendance"
            tone={SECTION_TONE.members}
            icon={Users}
            description={ctx.isAdmin ? "Who came to this class" : "Tap in when you join the class"}
          >
            {!installed ? (
              <AttendanceEmpty />
            ) : register ? (
              <RegisterPanel portalId={ctx.portal.id} classId={session.id} register={register} startsAt={session.starts_at} />
            ) : (
              <CheckInCard portalId={ctx.portal.id} classId={session.id} window={window} mark={myMark.mark} />
            )}
          </Panel>
        ) : null}

        {empty ? (
          <Panel>
            <p className="py-6 text-center text-muted-foreground">
              {ctx.isAdmin
                ? "Nothing attached to this class yet. Use New to add work or materials here, or “Move to class” on any existing item."
                : "Nothing has been added to this class yet."}
            </p>
          </Panel>
        ) : null}

        {assignments.length > 0 ? (
          <Panel
            title="Assignments"
            description="Work for this class"
            tone={KIND_TONE.assignment}
            icon={ClipboardList}
            bodyClassName="p-0 [&>ul]:rounded-none [&>ul]:border-0"
          >
            <AssignmentList
              portalId={ctx.portal.id}
              slug={slug}
              items={assignments}
              isAdmin={ctx.isAdmin}
              classes={classes}
              serverNow={serverNow}
              currentClassId={session.id}
            />
          </Panel>
        ) : null}

        {media.length > 0 ? (
          <Panel title="Recordings & media" tone={KIND_TONE.media} icon={Film}>
            <MediaGrid portalId={ctx.portal.id} slug={slug} items={media} isAdmin={ctx.isAdmin} classes={classes} />
          </Panel>
        ) : null}

        {resources.length > 0 ? (
          <Panel title="Resources" tone={KIND_TONE.resource} icon={FolderOpen}>
            <ResourceGrid portalId={ctx.portal.id} slug={slug} items={resources} isAdmin={ctx.isAdmin} classes={classes} />
          </Panel>
        ) : null}
      </div>
    </>
  );
}

/**
 * This student's own attendance row for one class. RLS limits the read to their
 * own row; `available` is false until migration 0029 is applied, so the page can
 * stay quiet instead of offering a button that cannot work.
 */
async function myAttendanceMark(classId: string): Promise<{
  mark: { status: AttendanceStatus; source: AttendanceSource; markedAt: string } | null;
  available: boolean;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("class_attendance")
      .select("status, source, marked_at")
      .eq("class_session_id", classId)
      .maybeSingle<{ status: AttendanceStatus; source: AttendanceSource; marked_at: string }>();
    if (error) {
      const missing = ["42P01", "PGRST205", "PGRST202", "42703"].includes(error.code ?? "");
      return { mark: null, available: !missing };
    }
    return { mark: data ? { status: data.status, source: data.source, markedAt: data.marked_at } : null, available: true };
  } catch {
    return { mark: null, available: false };
  }
}
