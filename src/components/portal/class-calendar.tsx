"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Plus,
  Pencil,
  Video,
  CircleSlash,
  CheckCircle2,
  Radio,
  Clock,
} from "lucide-react";
import {
  annotateSchedule,
  bucketByDate,
  dateKey,
  isJoinable,
  meetingProvider,
  monthGrid,
  type AnnotatedSession,
  type ClassSessionView,
  type SessionPhase,
} from "@/lib/class-schedule";
import { cn } from "@/lib/utils";

/**
 * The class calendar. One component serves both audiences:
 *   * students / viewers — read-only; tap a day to see what's on it
 *   * teachers (`manageMode`) — the same grid, but a day is a place to add a
 *     class and a session chip is a place to edit one
 *
 * Building one calendar rather than two means the thing a teacher edits is
 * literally the thing a student sees.
 *
 * Mobile gestures: swipe the grid left/right to change month. Desktop: arrow
 * buttons, plus full keyboard navigation across the grid (arrows move a day at a
 * time, PageUp/PageDown change month) because a calendar you can only use with a
 * mouse is a calendar half the class can't use.
 */

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Status is never colour alone: every phase carries an icon and a word too. */
const PHASE_META: Record<SessionPhase, { label: string; dot: string; text: string; Icon: typeof Clock }> = {
  live: { label: "Live now", dot: "bg-emerald-500", text: "text-emerald-700", Icon: Radio },
  next: { label: "Next class", dot: "bg-primary", text: "text-primary", Icon: Clock },
  upcoming: { label: "Upcoming", dot: "bg-indigo-400", text: "text-indigo-600", Icon: Clock },
  done: { label: "Held", dot: "bg-slate-400", text: "text-slate-600", Icon: CheckCircle2 },
  cancelled: { label: "Cancelled", dot: "bg-rose-500", text: "text-rose-600", Icon: CircleSlash },
  rescheduled: { label: "Moved", dot: "bg-amber-500", text: "text-amber-600", Icon: Clock },
};

export function ClassCalendar({
  sessions,
  joinLeadMinutes,
  manageMode = false,
  onAddOnDate,
  onEditSession,
}: {
  sessions: ClassSessionView[];
  joinLeadMinutes: number;
  manageMode?: boolean;
  onAddOnDate?: (date: Date) => void;
  onEditSession?: (id: string) => void;
}) {
  const [now, setNow] = useState<number | null>(null);
  const [cursor, setCursor] = useState(() => {
    const today = new Date();
    return { year: today.getFullYear(), month: today.getMonth() };
  });
  const [selected, setSelected] = useState<string>(() => dateKey(new Date()));
  const [slide, setSlide] = useState<"none" | "left" | "right">("none");
  const gridRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Clock is client-only so the server and first client render agree.
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const annotated = useMemo(
    () => annotateSchedule(sessions, now ?? Date.now()),
    [sessions, now]
  );
  const byDate = useMemo(() => bucketByDate(annotated), [annotated]);
  const days = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor]);
  const todayKey = dateKey(new Date(now ?? Date.now()));
  const selectedSessions = byDate.get(selected) ?? [];

  function shiftMonth(delta: 1 | -1) {
    setSlide(delta === 1 ? "left" : "right");
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
    window.setTimeout(() => setSlide("none"), 180);
  }

  function jumpToToday() {
    const today = new Date();
    setCursor({ year: today.getFullYear(), month: today.getMonth() });
    setSelected(dateKey(today));
  }

  // ---- Touch: horizontal swipe changes month -----------------------------
  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    if (t) touchStart.current = { x: t.clientX, y: t.clientY };
  }
  function onTouchEnd(e: React.TouchEvent) {
    const start = touchStart.current;
    const t = e.changedTouches[0];
    touchStart.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // Only treat it as a swipe when it's clearly horizontal, so a normal
    // vertical page scroll never flips the month by accident.
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.8) {
      shiftMonth(dx < 0 ? 1 : -1);
    }
  }

  // ---- Keyboard: arrows walk the grid ------------------------------------
  function onGridKeyDown(e: React.KeyboardEvent) {
    const deltas: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (e.key === "PageUp") {
      e.preventDefault();
      shiftMonth(-1);
      return;
    }
    if (e.key === "PageDown") {
      e.preventDefault();
      shiftMonth(1);
      return;
    }
    const delta = deltas[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    const [y, m, d] = selected.split("-").map(Number);
    const next = new Date(y!, m! - 1, d! + delta);
    setSelected(dateKey(next));
    if (next.getMonth() !== cursor.month || next.getFullYear() !== cursor.year) {
      setCursor({ year: next.getFullYear(), month: next.getMonth() });
    }
    // Move focus with the selection so screen readers follow along.
    window.requestAnimationFrame(() => {
      gridRef.current
        ?.querySelector<HTMLButtonElement>(`[data-day="${dateKey(next)}"]`)
        ?.focus();
    });
  }

  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      {/* ---- Month header ---- */}
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="Previous month"
          className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted active:scale-95"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>

        <div className="min-w-0 text-center">
          <p aria-live="polite" className="truncate text-sm font-bold sm:text-base">
            {MONTHS[cursor.month]} {cursor.year}
          </p>
          <button
            type="button"
            onClick={jumpToToday}
            className="text-[11px] font-semibold text-primary hover:underline"
          >
            Jump to today
          </button>
        </div>

        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="Next month"
          className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted active:scale-95"
        >
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {/* ---- Grid ---- */}
      <div
        ref={gridRef}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onKeyDown={onGridKeyDown}
        role="grid"
        aria-label={`Classes in ${MONTHS[cursor.month]} ${cursor.year}. Swipe or use arrow keys to move.`}
        className={cn(
          "touch-pan-y select-none px-1.5 pb-2 pt-1.5 transition-transform duration-150 sm:px-3",
          slide === "left" && "-translate-x-1",
          slide === "right" && "translate-x-1"
        )}
      >
        <div role="row" className="grid grid-cols-7">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              role="columnheader"
              className="py-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:text-[11px]"
            >
              <span className="sm:hidden">{d.charAt(0)}</span>
              <span className="hidden sm:inline">{d}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
          {days.map((day) => {
            const key = dateKey(day);
            const inMonth = day.getMonth() === cursor.month;
            const isToday = key === todayKey;
            const isSelected = key === selected;
            const items = byDate.get(key) ?? [];
            const label = `${day.getDate()} ${MONTHS[day.getMonth()]}${
              items.length ? `, ${items.length} class${items.length > 1 ? "es" : ""}` : ", no classes"
            }`;

            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                data-day={key}
                aria-label={label}
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setSelected(key)}
                className={cn(
                  // 44px minimum touch target, even on a 320px screen.
                  "relative flex min-h-[46px] flex-col items-center justify-start rounded-lg px-0.5 py-1.5 transition-colors sm:min-h-[62px] sm:py-2",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  !inMonth && "opacity-35",
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : isToday
                      ? "bg-primary-soft text-primary"
                      : "hover:bg-muted"
                )}
              >
                <span
                  className={cn(
                    "text-[13px] font-semibold tabular-nums leading-none sm:text-sm",
                    isToday && !isSelected && "font-bold"
                  )}
                >
                  {day.getDate()}
                </span>
                {isToday ? (
                  <span
                    className={cn(
                      "mt-0.5 text-[8px] font-bold uppercase tracking-wide sm:text-[9px]",
                      isSelected ? "text-primary-foreground/80" : "text-primary"
                    )}
                  >
                    Today
                  </span>
                ) : null}

                {items.length > 0 ? (
                  <span className="mt-auto flex items-center gap-0.5 pt-1" aria-hidden>
                    {items.slice(0, 3).map((s) => (
                      <span
                        key={s.id}
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isSelected ? "bg-primary-foreground/90" : PHASE_META[s.phase].dot
                        )}
                      />
                    ))}
                    {items.length > 3 ? (
                      <span
                        className={cn(
                          "text-[9px] font-bold leading-none",
                          isSelected ? "text-primary-foreground/90" : "text-muted-foreground"
                        )}
                      >
                        +{items.length - 3}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* ---- Agenda for the selected day ---- */}
      <div className="border-t bg-muted/30 p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold">
            {new Date(selected + "T12:00:00").toLocaleDateString(undefined, {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </h4>
          {manageMode ? (
            <button
              type="button"
              onClick={() => onAddOnDate?.(new Date(selected + "T12:00:00"))}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-elev1 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden /> Add class
            </button>
          ) : null}
        </div>

        {selectedSessions.length === 0 ? (
          <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
            No class on this day.
          </p>
        ) : (
          <ul className="space-y-2">
            {selectedSessions.map((s) => (
              <AgendaRow
                key={s.id}
                session={s}
                now={now ?? Date.now()}
                joinLeadMinutes={joinLeadMinutes}
                manageMode={manageMode}
                onEdit={onEditSession}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function AgendaRow({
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
  const meta = PHASE_META[session.phase];
  const time = new Date(session.starts_at).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const joinable = isJoinable(session, now, joinLeadMinutes) && !!session.resolvedMeetUrl;

  return (
    <li className="rounded-xl border bg-card p-3">
      <div className="flex items-start gap-2.5">
        <span className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", meta.dot)} aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold tabular-nums">{time}</span>
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide",
                meta.text
              )}
            >
              <meta.Icon className="h-3 w-3" aria-hidden />
              {meta.label}
            </span>
            {!session.is_published ? (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                Draft
              </span>
            ) : null}
          </div>

          <p
            className={cn(
              "mt-0.5 font-semibold",
              session.phase === "cancelled" && "text-muted-foreground line-through"
            )}
          >
            {session.title}
          </p>
          {session.topic ? (
            <p className="mt-0.5 text-sm text-muted-foreground">{session.topic}</p>
          ) : null}

          {session.status_reason ? (
            <p className={cn("mt-1 text-xs font-medium", meta.text)}>
              {session.phase === "cancelled" ? "Cancelled: " : "Note: "}
              {session.status_reason}
            </p>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {joinable && session.resolvedMeetUrl ? (
              <a
                href={session.resolvedMeetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-bold text-primary-foreground shadow-elev1 active:scale-95"
              >
                <Video className="h-3.5 w-3.5" aria-hidden /> Join {meetingProvider(session.resolvedMeetUrl)}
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
        </div>
      </div>
    </li>
  );
}
