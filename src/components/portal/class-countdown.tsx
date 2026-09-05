"use client";

import { useEffect, useMemo, useState } from "react";
import { Video, CalendarClock, CalendarX2, ArrowRight, Radio, MoveRight } from "lucide-react";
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
  type ClassSessionView,
} from "@/lib/class-schedule";
import { cn } from "@/lib/utils";

/**
 * The "when is my next class, and how do I get in" card.
 *
 * It is the first thing on the class page for a reason: in a real classroom the
 * single most asked question is *when*, and the second is *what's the link*.
 * Everything else on this page can wait a scroll.
 *
 * The clock only starts after mount (`now === null` server-side) so the markup
 * the server sends always matches the first client render — a hydration mismatch
 * on the most prominent element of the page is not a trade worth making.
 */

/** One d/h/m/s cell. Tabular numerals stop the box jittering as digits change. */
function Unit({ value, label, dim }: { value: number; label: string; dim?: boolean }) {
  return (
    <div
      className={cn(
        "flex min-w-[3.25rem] flex-1 flex-col items-center rounded-xl bg-white/15 px-2 py-2 backdrop-blur-sm sm:min-w-[4rem] sm:py-2.5",
        dim && "opacity-45"
      )}
    >
      <span className="text-2xl font-bold leading-none tabular-nums sm:text-3xl">
        {String(value).padStart(2, "0")}
      </span>
      <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] opacity-80 sm:text-[11px]">
        {label}
      </span>
    </div>
  );
}

function JoinButton({
  href,
  label,
  live,
}: {
  href: string;
  label: string;
  live: boolean;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        // 48px tall, full width on phones — this is the one button that must be
        // hittable while walking into a room.
        "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold shadow-elev2 transition-transform active:scale-[0.98] sm:w-auto sm:min-w-[13rem]",
        live
          ? "animate-pulse-slow bg-white text-emerald-700 hover:brightness-105"
          : "bg-white text-primary hover:brightness-105"
      )}
    >
      <Video className="h-5 w-5" aria-hidden />
      {label}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </a>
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
  const [now, setNow] = useState<number | null>(null);

  // Tick every second when a class is close, every 30s when it's days away —
  // a per-second re-render for a countdown reading "in 6 days" is pure battery.
  useEffect(() => {
    setNow(Date.now());
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const current = Date.now();
      setNow(current);
      const focus = findFocusSession(annotateSchedule(sessions, current));
      const distance = focus ? Math.abs(startMs(focus) - current) : Infinity;
      timer = setTimeout(schedule, distance < 60 * 60_000 ? 1000 : 30_000);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [sessions]);

  const focus = useMemo(() => {
    const annotated = annotateSchedule(sessions, now ?? Date.now());
    return findFocusSession(annotated);
  }, [sessions, now]);

  const tz = timezoneLabel || localTimezoneLabel();

  // ---- Empty state -------------------------------------------------------
  if (!focus) {
    return (
      <div className="rounded-[20px] border border-dashed bg-card p-5 text-center sm:p-6">
        <CalendarX2 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
        <p className="mt-2 font-semibold">No class scheduled yet</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {isAdmin
            ? "Add your class times and everyone gets a countdown, a calendar, and a reminder."
            : "Your teacher hasn't put the next class on the calendar yet."}
        </p>
        {isAdmin ? (
          <a
            href={manageHref}
            className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-elev1"
          >
            <CalendarClock className="h-4 w-4" aria-hidden /> Set up the schedule
          </a>
        ) : null}
      </div>
    );
  }

  const start = startMs(focus);
  const end = endMs(focus);
  const live = now !== null && now >= start && now < end;
  const canJoin = now !== null && isJoinable(focus, now, joinLeadMinutes) && !!focus.resolvedMeetUrl;
  const parts = countdownParts(start, now ?? start);
  const provider = meetingProvider(focus.resolvedMeetUrl);
  const opensAt = joinOpensAt(focus, joinLeadMinutes);

  // Days are hidden once we're inside a day — four boxes reading "00" is noise.
  const showDays = parts.days > 0;

  return (
    <section
      aria-label={live ? "Class in progress" : "Next class countdown"}
      className={cn(
        "relative overflow-hidden rounded-[20px] p-5 text-white shadow-elev2 sm:p-6",
        live
          ? "bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700"
          : "bg-gradient-to-br from-primary via-primary to-indigo-700"
      )}
    >
      {/* Soft corner glow — decorative only. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl"
      />

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        {/* ---- Identity: what and when ---- */}
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em]">
            {live ? (
              <>
                <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden /> Live now
              </>
            ) : (
              <>
                <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Next class
              </>
            )}
          </span>

          <h2 className="mt-2 text-balance text-xl font-bold leading-tight sm:text-2xl">
            {focus.title}
          </h2>
          {focus.topic ? (
            <p className="mt-1 line-clamp-2 text-sm text-white/85">{focus.topic}</p>
          ) : null}

          <p className="mt-2 text-sm font-medium text-white/90">
            {formatSessionTime(focus.starts_at)}
            {tz ? <span className="text-white/70"> · {tz}</span> : null}
          </p>

          {focus.moved_from ? (
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">
              <MoveRight className="h-3.5 w-3.5" aria-hidden />
              Moved from {formatSessionTime(focus.moved_from)}
              {focus.status_reason ? ` — ${focus.status_reason}` : ""}
            </p>
          ) : null}
        </div>

        {/* ---- Countdown + join ---- */}
        <div className="flex w-full flex-col gap-3 lg:w-auto lg:min-w-[19rem]">
          {live ? (
            <p
              className="text-center text-sm font-semibold text-white/90 lg:text-right"
              role="status"
            >
              Started {humanCountdown(start, now ?? start)} · ends{" "}
              {humanCountdown(end, now ?? start)}
            </p>
          ) : (
            <div
              className="flex gap-2"
              role="timer"
              aria-label={`Class starts ${humanCountdown(start, now ?? start)}`}
            >
              {showDays ? <Unit value={parts.days} label="days" /> : null}
              <Unit value={parts.hours} label="hrs" dim={now === null} />
              <Unit value={parts.minutes} label="min" dim={now === null} />
              <Unit value={parts.seconds} label="sec" dim={now === null} />
            </div>
          )}

          {canJoin && focus.resolvedMeetUrl ? (
            <JoinButton
              href={focus.resolvedMeetUrl}
              label={live ? `Join ${provider}` : `Join ${provider} now`}
              live={live}
            />
          ) : focus.resolvedMeetUrl ? (
            // Present but not yet usable: say *when* it unlocks rather than
            // showing a dead button with no explanation.
            <p className="rounded-full bg-white/15 px-4 py-2.5 text-center text-xs font-medium text-white/90">
              Join button opens {humanCountdown(opensAt, now ?? opensAt)}
              {joinLeadMinutes > 0 ? ` (${joinLeadMinutes} min before class)` : ""}
            </p>
          ) : (
            <p className="rounded-full bg-white/15 px-4 py-2.5 text-center text-xs font-medium text-white/90">
              {isAdmin ? "Add a meeting link so students can join" : "No meeting link yet"}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
