"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { annotateSchedule, wasMoved, type ClassSessionView, type SessionPhase } from "@/lib/class-schedule";
import { formatInZone, viewerTimeZone } from "@/lib/datetime";
import { utcToZonedParts } from "@/lib/schedule/recurrence";
import { useAddClassSheet, type ScheduleSettingsView } from "./schedule-manager";
import { cn } from "@/lib/utils";

/**
 * A month view of the classes.
 *
 * Days are laid out in the viewer's own time zone, so a class at 20:00 UTC sits
 * on the day a student in Karachi actually attends it (01:00 the next day). The
 * first render uses the classroom's zone — the server's and the browser's first
 * pass agree — and switches to the viewer's zone after mount.
 *
 * On a phone the grid shows dots and the chosen day's classes are listed below
 * it; from `sm` up each day lists its classes directly.
 */

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const CHIP: Record<SessionPhase, string> = {
  live: "bg-danger/15 text-danger",
  next: "bg-primary text-primary-foreground",
  upcoming: "bg-primary-soft text-primary",
  done: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground line-through",
};
const DOT: Record<SessionPhase, string> = {
  live: "bg-danger",
  next: "bg-primary",
  upcoming: "bg-primary/60",
  done: "bg-muted-foreground/40",
  cancelled: "bg-muted-foreground/30",
};

type Ym = { y: number; m: number }; // m: 0-11
const ymOf = (date: string): Ym => ({ y: +date.slice(0, 4), m: +date.slice(5, 7) - 1 });
const addMonths = ({ y, m }: Ym, n: number): Ym => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 });
const pad = (n: number) => String(n).padStart(2, "0");

export function ClassCalendar({
  sessions,
  serverNow,
  sourceTimeZone,
  classesHref,
  isAdmin,
  portalId,
  settings,
}: {
  sessions: ClassSessionView[];
  serverNow: number;
  sourceTimeZone: string | null;
  classesHref: string;
  isAdmin: boolean;
  portalId: string;
  settings: ScheduleSettingsView;
}) {
  const [zone, setZone] = useState(sourceTimeZone || "UTC");
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    setZone(viewerTimeZone());
    setNow(Date.now());
  }, []);

  const annotated = useMemo(() => annotateSchedule(sessions, now), [sessions, now]);
  const today = utcToZonedParts(now, zone).date;
  const focus = annotated.find((s) => s.phase === "live" || s.phase === "next");
  const [month, setMonth] = useState<Ym>(() => ymOf(utcToZonedParts(focus ? Date.parse(focus.starts_at) : serverNow, sourceTimeZone || "UTC").date));
  const [selected, setSelected] = useState<string | null>(null);
  const addSheet = useAddClassSheet(portalId, settings);

  const byDay = useMemo(() => {
    const map = new Map<string, typeof annotated>();
    for (const s of annotated) {
      const day = utcToZonedParts(Date.parse(s.starts_at), zone).date;
      const list = map.get(day) ?? [];
      list.push(s);
      map.set(day, list);
    }
    return map;
  }, [annotated, zone]);

  // Six rows of Monday-first weeks covering the month.
  const first = new Date(Date.UTC(month.y, month.m, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(Date.UTC(month.y, month.m, 1 - lead + i));
    return { date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, day: d.getUTCDate(), inMonth: d.getUTCMonth() === month.m };
  });
  const rows = cells.slice(35).some((c) => c.inMonth) ? cells : cells.slice(0, 35);
  const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const chosen = selected ?? (byDay.has(today) && ymOf(today).m === month.m ? today : null);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Previous month">
            <ChevronLeft aria-hidden />
          </Button>
          <Button size="icon-sm" variant="ghost" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Next month">
            <ChevronRight aria-hidden />
          </Button>
          <h3 className="ml-1 text-sm font-semibold" aria-live="polite">
            {monthLabel}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-[12px] text-muted-foreground sm:inline">Times in {zone.replace(/_/g, " ")}</span>
          <Button size="xs" variant="outline" onClick={() => { setMonth(ymOf(today)); setSelected(today); }}>
            Today
          </Button>
        </div>
      </div>

      <div role="grid" aria-label={`Classes in ${monthLabel}`} className="grid grid-cols-7 text-[12px]">
        {WEEK.map((w) => (
          <div key={w} role="columnheader" className="border-b px-1.5 py-1.5 text-center font-medium text-muted-foreground">
            {w}
          </div>
        ))}
        {rows.map((c) => {
          const list = byDay.get(c.date) ?? [];
          const isToday = c.date === today;
          return (
            <div
              key={c.date}
              role="gridcell"
              aria-selected={chosen === c.date}
              className={cn(
                "group relative min-h-14 border-b border-r p-1 last:border-r-0 sm:min-h-24 [&:nth-child(7n+7)]:border-r-0",
                !c.inMonth && "bg-muted/30 text-muted-foreground/60",
                chosen === c.date && "bg-accent/60"
              )}
            >
              <button
                type="button"
                onClick={() => setSelected(c.date)}
                className="absolute inset-0 sm:hidden"
                aria-label={`${c.date}: ${list.length} class${list.length === 1 ? "" : "es"}`}
              />
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "tabular flex size-6 items-center justify-center rounded-full text-[12px]",
                    isToday && "bg-primary font-semibold text-primary-foreground"
                  )}
                >
                  {c.day}
                </span>
                {isAdmin && c.inMonth ? (
                  <button
                    type="button"
                    onClick={() => addSheet.open(c.date)}
                    className="relative z-10 hidden size-5 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-accent group-hover:opacity-100 focus-visible:opacity-100 sm:flex"
                    aria-label={`Add a class on ${c.date}`}
                  >
                    <Plus className="size-3.5" aria-hidden />
                  </button>
                ) : null}
              </div>
              {/* Phones: dots. */}
              <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden" aria-hidden>
                {list.slice(0, 4).map((s) => (
                  <span key={s.id} className={cn("size-1.5 rounded-full", DOT[s.phase])} />
                ))}
              </div>
              {/* Larger screens: chips. */}
              <ul className="mt-1 hidden space-y-0.5 sm:block">
                {list.slice(0, 3).map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`${classesHref}/${s.id}`}
                      title={`${s.title} · ${formatInZone(s.starts_at, zone, "weekday-time")}${s.phase === "cancelled" ? " · cancelled" : wasMoved(s) ? " · moved" : ""}`}
                      className={cn("block truncate rounded px-1 py-0.5 text-[11px] leading-tight font-medium hover:brightness-95", CHIP[s.phase], !s.is_published && "opacity-60")}
                    >
                      <span className="tabular">{formatInZone(s.starts_at, zone, "time").replace(/:00/, "")}</span> {s.title}
                    </Link>
                  </li>
                ))}
                {list.length > 3 ? <li className="px-1 text-[11px] text-muted-foreground">+{list.length - 3} more</li> : null}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Phones: the chosen day's classes. */}
      <div className="border-t p-3 sm:hidden">
        {chosen ? (
          <>
            <p className="mb-2 text-[12px] font-medium text-muted-foreground">
              {new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${chosen}T00:00:00Z`))}
            </p>
            {(byDay.get(chosen) ?? []).length === 0 ? (
              <p className="text-[13px] text-muted-foreground">No classes.</p>
            ) : (
              <ul className="space-y-1.5">
                {(byDay.get(chosen) ?? []).map((s) => (
                  <li key={s.id}>
                    <Link href={`${classesHref}/${s.id}`} className="flex items-center gap-2 rounded-md border px-3 py-2 text-[13px]">
                      <span className={cn("size-2 shrink-0 rounded-full", DOT[s.phase])} aria-hidden />
                      <span className={cn("min-w-0 flex-1 truncate font-medium", s.phase === "cancelled" && "line-through")}>{s.title}</span>
                      <span className="tabular shrink-0 text-muted-foreground">{formatInZone(s.starts_at, zone, "time")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {isAdmin ? (
              <Button size="xs" variant="outline" className="mt-2" onClick={() => addSheet.open(chosen)}>
                <Plus aria-hidden /> Add a class this day
              </Button>
            ) : null}
          </>
        ) : (
          <p className="text-[13px] text-muted-foreground">Tap a day to see its classes.</p>
        )}
      </div>
      {addSheet.element}
    </div>
  );
}
