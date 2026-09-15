"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Video,
  CalendarClock,
  CalendarX2,
  ArrowUpRight,
  Radio,
  CheckCircle2,
} from "@/components/icons";
import {
  annotateSchedule,
  countdownParts,
  endMs,
  findFocusSession,
  humanCountdown,
  isJoinable,
  joinOpensAt,
  meetingProvider,
  startMs,
  urgencyOf,
  URGENCY_CLASS,
  type AnnotatedSession,
  type ClassSessionView,
} from "@/lib/class-schedule";
import { LocalTime } from "@/components/ui/local-time";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * "When is class, and how do I get in."
 *
 * Two modes:
 *   * no `classId` — follows the schedule: the live class, else the next one.
 *   * `classId` — pinned to one class (its own class page), including after it
 *     has ended.
 *
 * Correctness notes:
 *   * The clock ticks every second while visible and pauses in a hidden tab.
 *   * Times render through <LocalTime>: the viewer's own zone, with the zone
 *     label that actually matches it. (The old card printed local time next to
 *     the portal's "UTC" label — a 20:00 UTC class read "1:00 · UTC" in UTC+5.)
 *   * Until the browser clock starts, everything is computed from `serverNow`
 *     (the request time, passed from the page). The server render and the first
 *     browser render therefore agree exactly — no hydration mismatch — and the
 *     card shows the right class from the first paint instead of jumping.
 */

function useClock(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      if (id) clearInterval(id);
      id = undefined;
    };
    const start = () => {
      stop();
      setNow(Date.now());
      id = setInterval(() => setNow(Date.now()), 1000);
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  return now;
}

function Unit({ value, label, tone }: { value: number; label: string; tone: string }) {
  return (
    <div className="flex min-w-11 flex-col items-center">
      <span className={cn("tabular text-2xl font-semibold leading-none sm:text-[28px]", tone)}>
        {String(value).padStart(2, "0")}
      </span>
      <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

export function ClassCountdown({
  sessions,
  joinLeadMinutes,
  sourceTimeZone,
  classId,
  classesHref,
  manageHref,
  isAdmin = false,
  compact = false,
  serverNow,
}: {
  /** Request time from the server, used until the browser clock starts. */
  serverNow: number;
  sessions: ClassSessionView[];
  joinLeadMinutes: number;
  /** The portal's class timezone — what the schedule was defined in. */
  sourceTimeZone: string | null;
  /** Pin to one class instead of following the schedule. */
  classId?: string;
  /** Build a link to a class page, e.g. (id) => `/p/slug/classes/${id}`. */
  /** Base path for class pages (`/p/x/classes`); each class links to base/id. A string, not a function: this is a client component and props must serialize. */
  classesHref?: string;
  manageHref?: string;
  isAdmin?: boolean;
  compact?: boolean;
}) {
  const tick = useClock();
  const now = tick ?? serverNow;
  const annotated = useMemo(() => annotateSchedule(sessions, now), [sessions, now]);
  const focus = classId ? annotated.find((s) => s.id === classId) ?? null : findFocusSession(annotated);

  if (!focus) {
    return (
      <section className="rounded-lg border bg-card p-5 text-center">
        <CalendarX2 className="mx-auto size-5 text-muted-foreground" aria-hidden />
        <p className="mt-2 font-medium">No upcoming classes</p>
        <p className="mt-0.5 text-muted-foreground">
          {isAdmin
            ? "Schedule your classes and everyone gets a live countdown and a join button."
            : "The next class hasn't been scheduled yet."}
        </p>
        {isAdmin && manageHref ? (
          <Button asChild size="sm" className="mt-3">
            <Link href={manageHref}>
              <CalendarClock aria-hidden /> Schedule classes
            </Link>
          </Button>
        ) : null}
      </section>
    );
  }

  const upNext = classId
    ? []
    : annotated.filter((s) => s.id !== focus.id && (s.phase === "next" || s.phase === "upcoming")).slice(0, 2);

  return (
    <FocusCard
      session={focus}
      now={now}
      mounted={tick !== null}
      joinLeadMinutes={joinLeadMinutes}
      sourceTimeZone={sourceTimeZone}
      upNext={upNext}
      classesHref={classesHref}
      isAdmin={isAdmin}
      compact={compact}
      pinned={!!classId}
    />
  );
}

function FocusCard({
  session,
  now,
  mounted,
  joinLeadMinutes,
  sourceTimeZone,
  upNext,
  classesHref,
  isAdmin,
  compact,
  pinned,
}: {
  session: AnnotatedSession<ClassSessionView>;
  now: number;
  mounted: boolean;
  joinLeadMinutes: number;
  sourceTimeZone: string | null;
  upNext: AnnotatedSession<ClassSessionView>[];
  classesHref?: string;
  isAdmin: boolean;
  compact: boolean;
  pinned: boolean;
}) {
  const start = startMs(session);
  const end = endMs(session);
  const live = now >= start && now < end;
  const ended = session.phase === "done" || now >= end;
  const cancelled = session.phase === "cancelled";
  const canJoin = isJoinable(session, now, joinLeadMinutes) && !!session.resolvedMeetUrl;
  const provider = meetingProvider(session.resolvedMeetUrl);

  const target = live ? end : start;
  const parts = countdownParts(target, now);
  const tone = live ? "text-foreground" : URGENCY_CLASS[urgencyOf(start, now)].text;

  const label = cancelled
    ? { text: "Cancelled", className: "bg-danger/10 text-danger", Icon: CalendarX2 }
    : live
      ? { text: "Live now", className: "bg-danger/10 text-danger", Icon: Radio }
      : ended
        ? { text: "Held", className: "bg-muted text-muted-foreground", Icon: CheckCircle2 }
        : { text: pinned ? "Upcoming" : "Next class", className: "bg-primary-soft text-primary", Icon: CalendarClock };

  return (
    <section
      aria-label={live ? "Class in progress" : "Class countdown"}
      className="overflow-hidden rounded-lg border bg-card"
    >
      <div
        className={cn(
          "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6",
          compact ? "p-4" : "p-4 sm:p-5"
        )}
      >
        <div className="min-w-0 flex-1">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
              label.className
            )}
          >
            {live ? (
              <span className="relative flex size-1.5" aria-hidden>
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-danger opacity-75" />
                <span className="relative inline-flex size-1.5 rounded-full bg-danger" />
              </span>
            ) : (
              <label.Icon className="size-3" aria-hidden />
            )}
            {label.text}
          </span>

          <h2 className="mt-2 truncate text-base font-semibold sm:text-lg">
            {classesHref && !pinned ? (
              <Link href={`${classesHref}/${session.id}`} className="hover:underline">
                {session.title}
              </Link>
            ) : (
              session.title
            )}
          </h2>
          <p className="mt-0.5 text-muted-foreground">
            <LocalTime iso={session.starts_at} sourceTz={sourceTimeZone} showZone />
          </p>
          {cancelled && session.status_reason ? (
            <p className="mt-1 text-[13px] text-danger">Reason: {session.status_reason}</p>
          ) : session.topic ? (
            <p className="mt-1 line-clamp-2 text-[13px] text-muted-foreground">{session.topic}</p>
          ) : null}
        </div>

        {!cancelled && !ended ? (
          <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
            <div
              role="timer"
              aria-live="off"
              aria-label={live ? `Class ends ${humanCountdown(end, now)}` : `Class starts ${humanCountdown(start, now)}`}
              className={cn("flex items-end gap-1 transition-opacity sm:gap-2", !mounted && "opacity-40")}
            >
              {parts.days > 0 ? <Unit value={parts.days} label="days" tone={tone} /> : null}
              <Unit value={parts.hours} label="hrs" tone={tone} />
              <Unit value={parts.minutes} label="min" tone={tone} />
              <Unit value={parts.seconds} label="sec" tone={tone} />
            </div>
            <p className={cn("text-[11px] font-medium", live ? "text-danger" : "text-muted-foreground")}>
              {live ? "until this class ends" : "until the class starts"}
            </p>
          </div>
        ) : null}
      </div>

      {!cancelled ? (
        <div className="flex flex-col gap-2 border-t bg-muted/40 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          {canJoin && session.resolvedMeetUrl ? (
            <Button asChild size="sm" variant={live ? "default" : "tonal"} className="self-start">
              <a href={session.resolvedMeetUrl} target="_blank" rel="noopener noreferrer">
                <Video aria-hidden /> Join {provider} <ArrowUpRight aria-hidden />
              </a>
            </Button>
          ) : ended ? (
            <p className="text-[13px] text-muted-foreground">This class has ended.</p>
          ) : session.resolvedMeetUrl ? (
            <p className="inline-flex items-center gap-2 text-[13px] text-muted-foreground">
              <Radio className="size-3.5 shrink-0" aria-hidden />
              Join opens {humanCountdown(joinOpensAt(session, joinLeadMinutes), now)}
            </p>
          ) : (
            <p className="text-[13px] text-muted-foreground">
              {isAdmin ? "No meeting link set for this class yet." : "No meeting link yet."}
            </p>
          )}

          {upNext.length > 0 ? (
            <p className="truncate text-[12px] text-muted-foreground">
              <span className="font-medium text-foreground/70">Then </span>
              {upNext.map((s, i) => (
                <span key={s.id}>
                  {i > 0 ? " · " : ""}
                  <LocalTime iso={s.starts_at} sourceTz={sourceTimeZone} />
                </span>
              ))}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
