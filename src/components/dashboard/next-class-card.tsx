"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, CalendarX2, ExternalLink, ListChecks, Users, Video } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { CardLink, DashCard, Pill } from "@/components/dashboard/dash-card";
import { DateTile } from "@/components/dashboard/date-tile";
import {
  annotateSchedule,
  endMs,
  findFocusSession,
  humanCountdown,
  isJoinable,
  joinOpensAt,
  meetingProvider,
  type ClassSessionView,
} from "@/lib/class-schedule";
import { courseWeek } from "@/lib/dashboard";
import { formatInZone, viewerTimeZone, zoneLabel } from "@/lib/datetime";

const DAY_MS = 86_400_000;

/** Ticks every 15 seconds while the tab is visible; null until mounted. */
function useClock(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (id) clearInterval(id);
      setNow(Date.now());
      id = setInterval(() => setNow(Date.now()), 15_000);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (id) clearInterval(id);
        id = undefined;
      } else start();
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (id) clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  return now;
}

/**
 * The next class (or the one on now): its day, its time in the viewer's zone,
 * where it happens, which week of the course it is, and who it is for. When
 * the meeting opens, the card gains a Join button; the day before, it says
 * when Join opens.
 */
export function NextClassCard({
  sessions,
  serverNow,
  joinLeadMinutes,
  sourceTimeZone,
  classesHref,
  students,
  isAdmin,
}: {
  sessions: ClassSessionView[];
  serverNow: number;
  joinLeadMinutes: number;
  sourceTimeZone: string | null;
  /** /p/{slug}/classes */
  classesHref: string;
  students: number;
  isAdmin: boolean;
}) {
  const tick = useClock();
  const now = tick ?? serverNow;
  const [zone, setZone] = useState(sourceTimeZone || "UTC");
  useEffect(() => setZone(viewerTimeZone()), []);

  const annotated = useMemo(() => annotateSchedule(sessions, now), [sessions, now]);
  const focus = findFocusSession(annotated);

  if (!focus) {
    return (
      <DashCard title="Next class" icon={CalendarClock} action={<CardLink href={`${classesHref}?layout=calendar`}>View calendar</CardLink>} data-tour="next-class">
        <div className="flex flex-col items-center py-6 text-center">
          <CalendarX2 className="size-6 text-muted-foreground" aria-hidden />
          <p className="mt-2 font-medium">No upcoming classes</p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {isAdmin ? "Schedule classes and everyone gets a join button on time." : "The next class hasn't been scheduled yet."}
          </p>
          {isAdmin ? (
            <Button asChild size="sm" className="mt-3">
              <Link href={classesHref}>Schedule classes</Link>
            </Button>
          ) : null}
        </div>
      </DashCard>
    );
  }

  const live = focus.phase === "live";
  const joinable = isJoinable(focus, now, joinLeadMinutes) && !!focus.resolvedMeetUrl;
  const opensAt = joinOpensAt(focus, joinLeadMinutes);
  const week = courseWeek(sessions, focus);
  const end = new Date(endMs(focus)).toISOString();

  return (
    <DashCard
      title={live ? "Class on now" : "Next class"}
      icon={CalendarClock}
      action={<CardLink href={`${classesHref}?layout=calendar`}>View calendar</CardLink>}
      data-tour="next-class"
      bodyClassName="py-4"
    >
      <div className="flex gap-4">
        <DateTile iso={focus.starts_at} sourceTz={sourceTimeZone} className="h-[4.5rem] w-14" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <Link href={`${classesHref}/${focus.id}`} className="min-w-0 truncate text-[16px] font-semibold hover:underline hover:underline-offset-4">
              {focus.title}
            </Link>
            {live ? (
              <Pill tone="danger">
                <span aria-hidden className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-tone-fill opacity-75" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-tone-fill" />
                </span>
                Live now
              </Pill>
            ) : (
              <Pill tone="brand">Up next</Pill>
            )}
          </div>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            <time dateTime={focus.starts_at}>{formatInZone(focus.starts_at, zone, "time")}</time>
            {" – "}
            <time dateTime={end}>{formatInZone(end, zone, "time")}</time> ({zoneLabel(focus.starts_at, zone)})
          </p>
          {focus.topic ? <p className="mt-1 truncate text-[13px] text-foreground/80">{focus.topic}</p> : null}
        </div>
      </div>

      <ul className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] text-muted-foreground">
        <li className="inline-flex items-center gap-1.5">
          <Video className="size-4" aria-hidden />
          {focus.resolvedMeetUrl ? meetingProvider(focus.resolvedMeetUrl) : isAdmin ? <span className="text-warning">No meeting link yet</span> : "Link not posted yet"}
        </li>
        {week ? (
          <li className="inline-flex items-center gap-1.5">
            <ListChecks className="size-4" aria-hidden />
            Week {week}
          </li>
        ) : null}
        <li className="inline-flex items-center gap-1.5">
          <Users className="size-4" aria-hidden />
          {students} student{students === 1 ? "" : "s"}
        </li>
      </ul>

      {joinable ? (
        <Button asChild className="mt-4 w-full">
          <a href={focus.resolvedMeetUrl!} target="_blank" rel="noopener noreferrer">
            Join class <ExternalLink aria-hidden />
          </a>
        </Button>
      ) : focus.resolvedMeetUrl && opensAt > now && opensAt - now < DAY_MS ? (
        <p className="mt-3 rounded-md bg-muted/60 px-3 py-2 text-[13px] text-muted-foreground">
          Join opens in <span className="font-medium text-foreground">{humanCountdown(opensAt, now)}</span>
        </p>
      ) : null}
    </DashCard>
  );
}
