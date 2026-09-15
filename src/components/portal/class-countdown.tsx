"use client";

import { useEffect, useMemo, useState } from "react";
import { Video, CalendarClock, CalendarX2, ArrowUpRight, Radio } from "@/components/icons";
import {
  annotateSchedule,
  countdownParts,
  endMs,
  findFocusSession,
  formatSessionTime,
  humanCountdown,
  isJoinable,
  joinOpensAt,
  localTimezoneLabel,
  meetingProvider,
  startMs,
  urgencyOf,
  URGENCY_CLASS,
  type AnnotatedSession,
  type ClassSessionView,
} from "@/lib/class-schedule";
import { cn } from "@/lib/utils";

/**
 * "When is my next class, and how do I get in."
 *
 * This is the only class surface on the page, so it answers the whole question:
 * what's next, exactly how long until it, how to join, and what follows it.
 *
 * The clock ticks once a second, always. An earlier version dropped to a 30s
 * interval whenever the next class was more than an hour away — which is
 * precisely when a countdown is on screen longest, so the seconds digit sat
 * frozen and then jumped by 30. A single setState per second costs nothing; a
 * counter that visibly doesn't count costs all of the feature's credibility.
 * It does pause while the tab is hidden, and resyncs on the way back.
 */

/**
 * One d/h/m/s cell. Fixed width + tabular figures so nothing reflows on tick.
 * `tone` carries the urgency colour, which is always backed by the wording and
 * icon beside the timer — never colour on its own.
 */
function Unit({ value, label, tone }: { value: number; label: string; tone: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className={cn("tabular text-2xl font-semibold leading-none sm:text-[28px]", tone)}>
        {String(value).padStart(2, "0")}
      </span>
      <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

function Separator({ tone }: { tone: string }) {
  return (
    <span aria-hidden className={cn("pb-4 text-xl font-light opacity-40", tone)}>
      :
    </span>
  );
}

export function ClassCountdown({
  sessions,
  joinLeadMinutes,
  timezoneLabel,
  manageHref,
  isAdmin = false,
}: {
  sessions: ClassSessionView[];
  joinLeadMinutes: number;
  timezoneLabel: string | null;
  manageHref: string;
  isAdmin?: boolean;
}) {
  // null until mounted, so the server render and first client render agree.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    let id: ReturnType<typeof setInterval> | undefined;

    const start = () => {
      stop();
      setNow(Date.now());
      id = setInterval(() => setNow(Date.now()), 1000);
    };
    const stop = () => {
      if (id) clearInterval(id);
      id = undefined;
    };
    // A background tab's timers get throttled to nothing useful anyway; stopping
    // outright and resyncing on return is both cheaper and more accurate.
    const onVisibility = () => (document.hidden ? stop() : start());

    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const clock = now ?? Date.now();
  const annotated = useMemo(() => annotateSchedule(sessions, clock), [sessions, clock]);
  const focus = findFocusSession(annotated);
  const tz = timezoneLabel || localTimezoneLabel();

  // The two after the current one — enough to answer "when's the one after
  // that?" without rebuilding a calendar.
  const upNext = annotated
    .filter((s) => s.id !== focus?.id && (s.phase === "next" || s.phase === "upcoming"))
    .slice(0, 2);

  if (!focus) {
    return (
      <section className="rounded-lg border bg-card p-5 text-center">
        <CalendarX2 className="mx-auto h-5 w-5 text-muted-foreground" aria-hidden />
        <p className="mt-2 font-medium">No upcoming classes</p>
        <p className="mt-0.5 text-muted-foreground">
          {isAdmin
            ? "Add class times and everyone gets a live countdown and a join button."
            : "Your teacher hasn't scheduled the next class yet."}
        </p>
        {isAdmin ? (
          <a
            href={manageHref}
            className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground"
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Set up classes
          </a>
        ) : null}
      </section>
    );
  }

  return (
    <FocusCard
      session={focus}
      now={clock}
      mounted={now !== null}
      joinLeadMinutes={joinLeadMinutes}
      tz={tz}
      upNext={upNext}
      isAdmin={isAdmin}
    />
  );
}

function FocusCard({
  session,
  now,
  mounted,
  joinLeadMinutes,
  tz,
  upNext,
  isAdmin,
}: {
  session: AnnotatedSession<ClassSessionView>;
  now: number;
  mounted: boolean;
  joinLeadMinutes: number;
  tz: string;
  upNext: AnnotatedSession<ClassSessionView>[];
  isAdmin: boolean;
}) {
  const start = startMs(session);
  const end = endMs(session);
  const live = now >= start && now < end;
  const canJoin = isJoinable(session, now, joinLeadMinutes) && !!session.resolvedMeetUrl;
  const provider = meetingProvider(session.resolvedMeetUrl);

  // Live: count down to the end. Otherwise: count down to the start.
  const target = live ? end : start;
  const parts = countdownParts(target, now);
  const showDays = parts.days > 0;

  // The digits take the urgency colour: red inside the last 15 minutes, amber
  // within the hour, blue on the day, plain text beyond that. While a class is
  // running the timer counts down to the END, so it stays calm rather than
  // screaming red for the whole 90 minutes.
  const tone = live ? "text-foreground" : URGENCY_CLASS[urgencyOf(start, now)].text;

  return (
    <section
      aria-label={live ? "Class in progress" : "Next class"}
      className="overflow-hidden rounded-lg border bg-card"
    >
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5">
        {/* ---- What and when ---- */}
        <div className="min-w-0 flex-1">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
              live ? "bg-danger/10 text-danger" : "bg-primary-soft text-primary"
            )}
          >
            {live ? (
              <>
                <span className="relative flex h-1.5 w-1.5" aria-hidden>
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-danger" />
                </span>
                Live now
              </>
            ) : (
              <>
                <CalendarClock className="h-3 w-3" aria-hidden /> Next class
              </>
            )}
          </span>

          <h2 className="mt-2 truncate text-base font-semibold sm:text-lg">{session.title}</h2>
          <p className="mt-0.5 text-muted-foreground">
            {formatSessionTime(session.starts_at)}
            {tz ? <span className="opacity-70"> · {tz}</span> : null}
          </p>
          {session.topic ? (
            <p className="mt-1 line-clamp-2 text-[13px] text-muted-foreground">{session.topic}</p>
          ) : null}
        </div>

        {/* ---- Countdown ---- */}
        <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
          <div
            role="timer"
            aria-live="off"
            aria-label={
              live
                ? `Class ends ${humanCountdown(end, now)}`
                : `Class starts ${humanCountdown(start, now)}`
            }
            className={cn(
              "flex items-end gap-2 transition-opacity sm:gap-3",
              !mounted && "opacity-40"
            )}
          >
            {showDays ? (
              <>
                <Unit value={parts.days} label="days" tone={tone} />
                <Separator tone={tone} />
              </>
            ) : null}
            <Unit value={parts.hours} label="hrs" tone={tone} />
            <Separator tone={tone} />
            <Unit value={parts.minutes} label="min" tone={tone} />
            <Separator tone={tone} />
            <Unit value={parts.seconds} label="sec" tone={tone} />
          </div>
          <p className={cn("text-[11px] font-medium", live ? "text-danger" : tone)}>
            {live ? "until this class ends" : "until the class starts"}
          </p>
        </div>
      </div>

      {/* ---- Join + what's after ---- */}
      <div className="flex flex-col gap-3 border-t bg-muted/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        {canJoin && session.resolvedMeetUrl ? (
          <a
            href={session.resolvedMeetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-semibold transition-colors",
              live
                ? "bg-brand text-brand-foreground hover:brightness-105"
                : "bg-primary text-primary-foreground hover:brightness-110"
            )}
          >
            <Video className="h-4 w-4" aria-hidden />
            Join {provider}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        ) : session.resolvedMeetUrl ? (
          // Say when it unlocks rather than showing a dead button.
          <p className="inline-flex items-center gap-2 text-[13px] text-muted-foreground">
            <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Join opens {humanCountdown(joinOpensAt(session, joinLeadMinutes), now)}
          </p>
        ) : (
          <p className="text-[13px] text-muted-foreground">
            {isAdmin ? "No meeting link set for this class yet." : "No meeting link yet."}
          </p>
        )}

        {upNext.length > 0 ? (
          <p className="truncate text-[12px] text-muted-foreground">
            <span className="font-medium text-foreground/70">Then</span>{" "}
            {upNext.map((s) => formatSessionTime(s.starts_at)).join(" · ")}
          </p>
        ) : null}
      </div>
    </section>
  );
}
