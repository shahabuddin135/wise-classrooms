import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ClipboardList, EyeOff, Film, FolderOpen, LayoutGrid, ListChecks } from "@/components/icons";
import { getSchedule, toSessionViews, classContents, listClassSeries } from "@/lib/data/schedule";
import { annotateSchedule, wasMoved } from "@/lib/class-schedule";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader, Panel, EmptyState } from "@/components/shell/page-header";
import { ClassCountdown } from "@/components/portal/class-countdown";
import { ClassCalendar } from "@/components/schedule/class-calendar";
import { ClassGrid, CLASS_PHASE } from "@/components/schedule/class-grid";
import { ClassRowMenu, ScheduleToolbar, SeriesList } from "@/components/schedule/schedule-manager";
import { LocalTime } from "@/components/ui/local-time";
import { ToneBadge } from "@/components/ui/tone";
import { KIND_TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Classes" };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const VIEWS = [
  { id: "latest", label: "Latest" },
  { id: "upcoming", label: "Upcoming" },
  { id: "all", label: "All" },
] as const;

export default async function ClassesPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  // "past" was the old name for "latest"; links to it still land.
  const view = sp.view === "past" ? "latest" : (VIEWS.find((v) => v.id === sp.view)?.id ?? "latest");
  // Cards by default: a class is something you open for its work, not a row in a timetable.
  const layout = sp.layout === "calendar" ? "calendar" : sp.layout === "list" ? "list" : "grid";
  const ctx = await portalContext(slug);
  const serverNow = Date.now();
  const base = portalHref(slug, "classes");

  const [schedule, contents, series] = await Promise.all([
    getSchedule(ctx.portal.id, ctx.isGhost),
    classContents(ctx.portal.id, ctx.isGhost),
    ctx.isAdmin ? listClassSeries(ctx.portal.id) : Promise.resolve([]),
  ]);
  const sessions = toSessionViews(schedule.sessions, schedule.settings);
  const annotated = annotateSchedule(sessions, serverNow);
  const tz = schedule.settings.timezone;
  const settings = {
    timezone: schedule.settings.timezone,
    joinLeadMinutes: schedule.settings.joinLeadMinutes,
    defaultMeetUrl: schedule.settings.defaultMeetUrl,
  };

  const isPast = (s: (typeof annotated)[number]) =>
    s.phase === "done" || (s.phase === "cancelled" && Date.parse(s.starts_at) < serverNow);
  // Latest: the class live or next, then the ones held, newest first; that is
  // where the work and recordings are. Upcoming reads soonest first.
  const shown =
    view === "all"
      ? annotated
      : view === "upcoming"
        ? annotated.filter((s) => !isPast(s))
        : [...annotated.filter((s) => s.phase === "live" || s.phase === "next"), ...annotated.filter(isPast).reverse()];

  const href = (next: { view?: string; layout?: string }) => {
    const q = new URLSearchParams();
    const v = next.view ?? view;
    const l = next.layout ?? layout;
    if (v !== "latest") q.set("view", v);
    if (l !== "grid") q.set("layout", l);
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };

  const segmented = (items: { id: string; label: React.ReactNode; to: string; active: boolean }[], label: string) => (
    <nav aria-label={label} className="inline-flex rounded-md bg-muted p-0.5">
      {items.map((i) => (
        <Link
          key={i.id}
          href={i.to}
          aria-current={i.active ? "page" : undefined}
          className={cn(
            "inline-flex items-center gap-1 rounded px-2.5 py-1 text-[13px] font-medium transition-colors",
            i.active ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <>
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Classes" }])}
        section="classes"
        title="Classes"
        description="Every class in the course, each with its own assignments, resources and recordings."
        actions={
          ctx.isAdmin ? (
            <ScheduleToolbar
              portalId={ctx.portal.id}
              settings={settings}
              upcoming={sessions
                .filter((s) => Date.parse(s.starts_at) > serverNow)
                .map((s) => ({ id: s.id, title: s.title, starts_at: s.starts_at }))}
            />
          ) : null
        }
      />

      {sessions.length > 0 ? (
        <div className="mb-5">
          <ClassCountdown
            serverNow={serverNow}
            sessions={sessions}
            joinLeadMinutes={schedule.settings.joinLeadMinutes}
            sourceTimeZone={tz}
            classesHref={base}
            isAdmin={ctx.isAdmin}
            compact
          />
        </div>
      ) : null}

      <Panel
        title={`${annotated.length} class${annotated.length === 1 ? "" : "es"}`}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {layout !== "calendar"
              ? segmented(
                  VIEWS.map((v) => ({ id: v.id, label: v.label, to: href({ view: v.id }), active: view === v.id })),
                  "Filter classes"
                )
              : null}
            {segmented(
              [
                {
                  id: "grid",
                  label: (
                    <>
                      <LayoutGrid className="size-3.5" aria-hidden />
                      <span className="sr-only sm:not-sr-only">Cards</span>
                    </>
                  ),
                  to: href({ layout: "grid" }),
                  active: layout === "grid",
                },
                {
                  id: "list",
                  label: (
                    <>
                      <ListChecks className="size-3.5" aria-hidden />
                      <span className="sr-only sm:not-sr-only">List</span>
                    </>
                  ),
                  to: href({ layout: "list" }),
                  active: layout === "list",
                },
                {
                  id: "calendar",
                  label: (
                    <>
                      <CalendarClock className="size-3.5" aria-hidden />
                      <span className="sr-only sm:not-sr-only">Calendar</span>
                    </>
                  ),
                  to: href({ layout: "calendar" }),
                  active: layout === "calendar",
                },
              ],
              "Layout"
            )}
          </div>
        }
        bodyClassName="p-0"
      >
        {layout === "calendar" ? (
          <ClassCalendar
            sessions={sessions}
            serverNow={serverNow}
            sourceTimeZone={tz}
            classesHref={base}
            isAdmin={ctx.isAdmin}
            portalId={ctx.portal.id}
            settings={settings}
          />
        ) : layout === "grid" && shown.length > 0 ? (
          <ClassGrid sessions={shown} base={base} timeZone={tz} contents={contents} className="p-4" />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<CalendarClock />}
            tone={KIND_TONE.class}
            title={sessions.length === 0 ? "No classes scheduled yet" : view === "latest" ? "No classes held yet" : "No upcoming classes"}
            description={
              sessions.length === 0
                ? ctx.isAdmin
                  ? "Add one class, or set up repeating classes for the whole term. Each class gets its own page for work and materials."
                  : "Your teacher hasn't scheduled classes yet."
                : undefined
            }
          />
        ) : (
          <ul className="divide-y">
            {shown.map((s) => {
              const phase = CLASS_PHASE[s.phase];
              const c = contents.get(s.id);
              const moved = wasMoved(s);
              return (
                <li
                  key={s.id}
                  className={cn(
                    phase.tone,
                    "group relative border-l-[3px] transition-colors hover:bg-tone-soft/40",
                    phase.solid ? "border-l-tone-fill bg-tone-soft/30" : "border-l-transparent"
                  )}
                >
                  <div className="flex items-center gap-3 px-4 py-3">
                    <span
                      className={cn(
                        "tabular flex size-9 shrink-0 items-center justify-center rounded-md text-[13px] font-bold",
                        phase.solid ? "bg-tone-fill text-tone-on-fill" : s.phase === "done" ? "bg-tone-soft text-tone" : "border bg-card text-tone"
                      )}
                    >
                      {s.index}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`${base}/${s.id}`}
                        className={cn(
                          "font-medium outline-none after:absolute after:inset-0 focus-visible:underline",
                          s.phase === "cancelled" && "text-muted-foreground line-through"
                        )}
                      >
                        {s.title}
                      </Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-muted-foreground">
                        <LocalTime iso={s.starts_at} sourceTz={tz} />
                        {moved && s.moved_from ? (
                          <span className="text-warning">
                            · moved from <LocalTime iso={s.moved_from} sourceTz={tz} style="date" />
                          </span>
                        ) : null}
                        {s.topic ? <span className="hidden truncate sm:inline">· {s.topic}</span> : null}
                        {(s.phase === "cancelled" || moved) && s.status_reason ? (
                          <span className={s.phase === "cancelled" ? "text-danger" : "text-warning"}>· {s.status_reason}</span>
                        ) : null}
                        {!s.is_published ? (
                          <span className="inline-flex items-center gap-1">
                            · <EyeOff className="size-3" aria-hidden /> Hidden
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="hidden shrink-0 items-center gap-3 text-[12px] text-muted-foreground md:flex">
                      {c?.assignments ? (
                        <ToneBadge tone={KIND_TONE.assignment} icon={ClipboardList}>
                          <span className="sr-only">Assignments: </span>
                          {c.assignments}
                        </ToneBadge>
                      ) : null}
                      {c?.resources ? (
                        <ToneBadge tone={KIND_TONE.resource} icon={FolderOpen}>
                          <span className="sr-only">Resources: </span>
                          {c.resources}
                        </ToneBadge>
                      ) : null}
                      {c?.media ? (
                        <ToneBadge tone={KIND_TONE.media} icon={Film}>
                          <span className="sr-only">Media: </span>
                          {c.media}
                        </ToneBadge>
                      ) : null}
                    </div>
                    <ToneBadge tone={phase.tone} icon={phase.Icon} solid={phase.solid} className="shrink-0">
                      {phase.label}
                    </ToneBadge>
                    {ctx.isAdmin ? (
                      <div className="relative z-10">
                        <ClassRowMenu portalId={ctx.portal.id} session={s} settings={settings} />
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {ctx.isAdmin && series.length > 0 ? (
        <Panel
          title="Repeating classes"
          description="Edit a series to re-time its future classes"
          tone={KIND_TONE.class}
          icon={CalendarClock}
          className="mt-4"
          bodyClassName="p-0"
        >
          <SeriesList portalId={ctx.portal.id} settings={settings} series={series} />
        </Panel>
      ) : null}
    </>
  );
}
