import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  ClipboardList,
  Film,
  FolderOpen,
  Radio,
  type AppIcon,
} from "@/components/icons";
import { getSchedule, toSessionViews, classContentCounts } from "@/lib/data/schedule";
import { annotateSchedule, type SessionPhase } from "@/lib/class-schedule";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader, Panel, EmptyState } from "@/components/shell/page-header";
import { ClassCountdown } from "@/components/portal/class-countdown";
import { LocalTime } from "@/components/ui/local-time";
import { cn } from "@/lib/utils";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Classes" };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const PHASE: Record<SessionPhase, { label: string; className: string; Icon: AppIcon }> = {
  live: { label: "Live now", className: "bg-danger/10 text-danger", Icon: Radio },
  next: { label: "Up next", className: "bg-primary-soft text-primary", Icon: CalendarClock },
  upcoming: { label: "Upcoming", className: "bg-muted text-muted-foreground", Icon: CalendarClock },
  done: { label: "Held", className: "bg-muted text-muted-foreground", Icon: CheckCircle2 },
  cancelled: { label: "Cancelled", className: "bg-danger/10 text-danger", Icon: CalendarX2 },
  rescheduled: { label: "Moved", className: "bg-warning/10 text-warning", Icon: CalendarClock },
};

const VIEWS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "all", label: "All" },
] as const;

export default async function ClassesPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const rawView = (await searchParams).view;
  const view = VIEWS.find((v) => v.id === rawView)?.id ?? "upcoming";
  const ctx = await portalContext(slug);
  const serverNow = Date.now();

  const [schedule, counts] = await Promise.all([
    getSchedule(ctx.portal.id, ctx.isGhost),
    classContentCounts(ctx.portal.id, ctx.isGhost),
  ]);
  const sessions = toSessionViews(schedule.sessions, schedule.settings);
  const annotated = annotateSchedule(sessions, serverNow);
  const tz = schedule.settings.timezone;

  const shown = annotated.filter((s) => {
    if (view === "all") return true;
    const past = s.phase === "done" || (s.phase === "cancelled" && Date.parse(s.starts_at) < serverNow);
    return view === "past" ? past : !past;
  });
  // Past classes read most-recent first; upcoming read soonest first.
  if (view === "past") shown.reverse();

  return (
    <>
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Classes" }])}
        title="Classes"
        description="Every class in the course, each with its own assignments, resources and recordings."
      />

      {sessions.length > 0 ? (
        <div className="mb-5">
          <ClassCountdown
            serverNow={serverNow}
            sessions={sessions}
            joinLeadMinutes={schedule.settings.joinLeadMinutes}
            sourceTimeZone={tz}
            classesHref={portalHref(slug, "classes")}
            isAdmin={ctx.isAdmin}
            compact
          />
        </div>
      ) : null}

      <Panel
        title={`${annotated.length} class${annotated.length === 1 ? "" : "es"}`}
        actions={
          <nav aria-label="Filter classes" className="inline-flex rounded-md bg-muted p-0.5">
            {VIEWS.map((v) => (
              <Link
                key={v.id}
                href={v.id === "upcoming" ? portalHref(slug, "classes") : `${portalHref(slug, "classes")}?view=${v.id}`}
                aria-current={view === v.id ? "page" : undefined}
                className={cn(
                  "rounded px-2.5 py-1 text-[13px] font-medium transition-colors",
                  view === v.id ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {v.label}
              </Link>
            ))}
          </nav>
        }
        bodyClassName="p-0"
      >
        {shown.length === 0 ? (
          <EmptyState
            icon={<CalendarClock />}
            title={sessions.length === 0 ? "No classes scheduled yet" : view === "past" ? "No classes held yet" : "No upcoming classes"}
            description={
              sessions.length === 0
                ? ctx.isAdmin
                  ? "Schedule the course's classes and each one gets its own page for work and materials."
                  : "Your teacher hasn't scheduled classes yet."
                : undefined
            }
          />
        ) : (
          <ul className="divide-y">
            {shown.map((s) => {
              const phase = PHASE[s.phase];
              const c = counts.get(s.id);
              return (
                <li key={s.id} className="group relative transition-colors hover:bg-accent/60">
                  <div className="flex items-center gap-3 px-4 py-3">
                    <span
                      className={cn(
                        "tabular flex size-9 shrink-0 items-center justify-center rounded-md border text-[13px] font-semibold",
                        s.phase === "next" || s.phase === "live" ? "border-primary/40 bg-primary-soft text-primary" : "bg-card text-muted-foreground"
                      )}
                    >
                      {s.index}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={portalHref(slug, `classes/${s.id}`)}
                        className={cn(
                          "font-medium outline-none after:absolute after:inset-0 focus-visible:underline",
                          s.phase === "cancelled" && "text-muted-foreground line-through"
                        )}
                      >
                        {s.title}
                      </Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-muted-foreground">
                        <LocalTime iso={s.starts_at} sourceTz={tz} />
                        {s.topic ? <span className="hidden truncate sm:inline">· {s.topic}</span> : null}
                        {s.phase === "cancelled" && s.status_reason ? <span className="text-danger">· {s.status_reason}</span> : null}
                      </p>
                    </div>
                    <div className="hidden shrink-0 items-center gap-3 text-[12px] text-muted-foreground md:flex">
                      {c?.assignments ? (
                        <span className="inline-flex items-center gap-1" title="Assignments">
                          <ClipboardList className="size-3.5" aria-hidden /> {c.assignments}
                        </span>
                      ) : null}
                      {c?.resources ? (
                        <span className="inline-flex items-center gap-1" title="Resources">
                          <FolderOpen className="size-3.5" aria-hidden /> {c.resources}
                        </span>
                      ) : null}
                      {c?.media ? (
                        <span className="inline-flex items-center gap-1" title="Media">
                          <Film className="size-3.5" aria-hidden /> {c.media}
                        </span>
                      ) : null}
                    </div>
                    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold", phase.className)}>
                      <phase.Icon className="size-3" aria-hidden /> {phase.label}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
