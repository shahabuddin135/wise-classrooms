import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getClassWithContent, getSchedule, toSessionViews, listClassOptions } from "@/lib/data/schedule";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { ClassCountdown } from "@/components/portal/class-countdown";
import { AssignmentList } from "@/components/content/assignment-list";
import { MediaGrid, ResourceGrid } from "@/components/content/library-grid";
import { NewContentMenu } from "@/components/content/content-sheet";
import { ClassRowMenu } from "@/components/schedule/schedule-manager";
import { portalContext } from "../../portal-context";
import { CalendarClock, ClipboardList, Film, FolderOpen } from "@/components/icons";
import { KIND_TONE } from "@/lib/ui/tones";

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
  const empty = assignments.length === 0 && resources.length === 0 && media.length === 0;

  return (
    <>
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
