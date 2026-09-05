"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  CircleSlash,
  Radio,
  MoveRight,
  ChevronDown,
  Video,
  Pencil,
} from "lucide-react";
import {
  annotateSchedule,
  formatSessionTime,
  humanCountdown,
  isJoinable,
  meetingProvider,
  scheduleProgress,
  startMs,
  type AnnotatedSession,
  type ClassSessionView,
  type SessionPhase,
} from "@/lib/class-schedule";
import { cn } from "@/lib/utils";

/**
 * The course roadmap — every class in order, with the term's progress derived
 * from the clock rather than from anyone remembering to tick a box.
 *
 * "1 Sept done, 5 Sept done, the rest highlight themselves from here" is the
 * whole feature: `annotateSchedule` decides what's held, what's next, and what's
 * still ahead each time the page renders. Teachers only intervene for the things
 * a clock can't know — a cancellation or a move — and those keep their reason
 * visible in the timeline instead of quietly disappearing.
 */

const PHASE_STYLE: Record<
  SessionPhase,
  { node: string; ring: string; Icon: typeof Circle; label: string; labelClass: string }
> = {
  done: {
    node: "bg-slate-200 text-slate-600",
    ring: "",
    Icon: CheckCircle2,
    label: "Held",
    labelClass: "text-slate-600 bg-slate-100",
  },
  live: {
    node: "bg-emerald-500 text-white",
    ring: "ring-4 ring-emerald-500/25",
    Icon: Radio,
    label: "Live now",
    labelClass: "text-emerald-700 bg-emerald-100",
  },
  next: {
    node: "bg-primary text-primary-foreground",
    ring: "ring-4 ring-primary/20",
    Icon: Circle,
    label: "Up next",
    labelClass: "text-primary bg-primary-soft",
  },
  upcoming: {
    node: "bg-card text-muted-foreground border-2 border-dashed",
    ring: "",
    Icon: Circle,
    label: "Upcoming",
    labelClass: "text-muted-foreground bg-muted",
  },
  cancelled: {
    node: "bg-rose-100 text-rose-600",
    ring: "",
    Icon: CircleSlash,
    label: "Cancelled",
    labelClass: "text-rose-700 bg-rose-100",
  },
  rescheduled: {
    node: "bg-amber-100 text-amber-700",
    ring: "",
    Icon: MoveRight,
    label: "Moved",
    labelClass: "text-amber-700 bg-amber-100",
  },
};

/** Past classes stay collapsed so week 12 doesn't start with eleven weeks of scroll. */
const VISIBLE_PAST = 2;

export function ClassRoadmap({
  sessions,
  joinLeadMinutes,
  manageMode = false,
  onEditSession,
}: {
  sessions: ClassSessionView[];
  joinLeadMinutes: number;
  manageMode?: boolean;
  onEditSession?: (id: string) => void;
}) {
  const [now, setNow] = useState<number | null>(null);
  const [showAllPast, setShowAllPast] = useState(false);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const annotated = useMemo(
    () => annotateSchedule(sessions, now ?? Date.now()),
    [sessions, now]
  );
  const progress = useMemo(() => scheduleProgress(annotated), [annotated]);

  // Everything before the current position, so it can be folded away.
  const pivot = annotated.findIndex((s) => s.phase === "live" || s.phase === "next");
  const cutoff = pivot === -1 ? annotated.length : pivot;
  const hiddenCount = Math.max(0, cutoff - VISIBLE_PAST);
  const visible = showAllPast || hiddenCount === 0 ? annotated : annotated.slice(hiddenCount);

  if (annotated.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        No classes on the roadmap yet.
      </p>
    );
  }

  return (
    <div>
      {/* ---- Term progress ---- */}
      <div className="mb-4 rounded-xl border bg-muted/40 p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-sm font-bold">
            {progress.held} of {progress.held + progress.remaining} classes held
          </p>
          <p className="text-xs font-medium text-muted-foreground">
            {progress.remaining} to go
            {progress.cancelled > 0 ? ` · ${progress.cancelled} cancelled` : ""}
          </p>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-border"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Course progress"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-indigo-500 transition-[width] duration-500"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </div>

      {hiddenCount > 0 && !showAllPast ? (
        <button
          type="button"
          onClick={() => setShowAllPast(true)}
          className="mb-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-input bg-card px-3.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
        >
          <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          Show {hiddenCount} earlier class{hiddenCount > 1 ? "es" : ""}
        </button>
      ) : null}

      {/* ---- Timeline ---- */}
      <ol className="relative space-y-2.5">
        {/* The spine. Sits behind the nodes and stops short of the last one. */}
        <span
          aria-hidden
          className="absolute bottom-6 left-[15px] top-6 w-px bg-border sm:left-[19px]"
        />

        {visible.map((session) => (
          <RoadmapRow
            key={session.id}
            session={session}
            now={now ?? Date.now()}
            joinLeadMinutes={joinLeadMinutes}
            manageMode={manageMode}
            onEdit={onEditSession}
          />
        ))}
      </ol>
    </div>
  );
}

function RoadmapRow({
  session,
  now,
  joinLeadMinutes,
  manageMode,
  onEdit,
}: {
  session: AnnotatedSession<ClassSessionView>;
  now: number;
  joinLeadMinutes: number;
  manageMode: boolean;
  onEdit?: (id: string) => void;
}) {
  const style = PHASE_STYLE[session.phase];
  const highlighted = session.phase === "live" || session.phase === "next";
  const joinable = isJoinable(session, now, joinLeadMinutes) && !!session.resolvedMeetUrl;

  return (
    <li className="relative flex gap-3 sm:gap-4">
      {/* Node */}
      <span
        aria-hidden
        className={cn(
          "relative z-10 mt-0.5 flex h-[31px] w-[31px] shrink-0 items-center justify-center rounded-full text-xs font-bold shadow-sm sm:h-[39px] sm:w-[39px] sm:text-sm",
          style.node,
          style.ring
        )}
      >
        {session.phase === "done" || session.phase === "cancelled" ? (
          <style.Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
        ) : (
          session.index
        )}
      </span>

      {/* Card */}
      <div
        className={cn(
          "min-w-0 flex-1 rounded-xl border p-3 transition-colors sm:p-3.5",
          highlighted ? "border-primary/40 bg-primary-soft/25 shadow-elev1" : "bg-card",
          session.phase === "done" && "bg-muted/30",
          session.phase === "cancelled" && "border-rose-200 bg-rose-50/50"
        )}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
              style.labelClass
            )}
          >
            <style.Icon className="h-3 w-3" aria-hidden />
            {style.label}
          </span>
          {!session.is_published ? (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
              Draft
            </span>
          ) : null}
          {highlighted ? (
            <span className="text-[11px] font-semibold text-primary">
              {session.phase === "live"
                ? "happening now"
                : humanCountdown(startMs(session), now)}
            </span>
          ) : null}
        </div>

        <h4
          className={cn(
            "mt-1 font-semibold leading-snug",
            session.phase === "cancelled" && "text-muted-foreground line-through",
            session.phase === "done" && "text-foreground/80"
          )}
        >
          {session.title}
        </h4>
        {session.topic ? (
          <p className="mt-0.5 text-sm text-muted-foreground">{session.topic}</p>
        ) : null}

        <p className="mt-1 text-xs font-medium text-muted-foreground">
          {formatSessionTime(session.starts_at)}
        </p>

        {session.moved_from ? (
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
            <MoveRight className="h-3 w-3" aria-hidden />
            Moved from {formatSessionTime(session.moved_from)}
          </p>
        ) : null}

        {session.status_reason ? (
          <p
            className={cn(
              "mt-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium",
              session.phase === "cancelled"
                ? "bg-rose-100 text-rose-800"
                : "bg-amber-50 text-amber-800"
            )}
          >
            <span className="font-bold">
              {session.phase === "cancelled" ? "Why it's cancelled: " : "Note: "}
            </span>
            {session.status_reason}
          </p>
        ) : null}

        {joinable || manageMode ? (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {joinable && session.resolvedMeetUrl ? (
              <a
                href={session.resolvedMeetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-bold text-primary-foreground shadow-elev1 active:scale-95"
              >
                <Video className="h-3.5 w-3.5" aria-hidden />
                Join {meetingProvider(session.resolvedMeetUrl)}
              </a>
            ) : null}
            {manageMode ? (
              <button
                type="button"
                onClick={() => onEdit?.(session.id)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-input bg-card px-3.5 text-xs font-semibold hover:bg-muted active:scale-95"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}
