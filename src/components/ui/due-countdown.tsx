"use client";

import { useEffect, useState } from "react";
import { AlarmClock, CalendarCheck2, CircleAlert, Clock } from "@/components/icons";
import { humanCountdown, urgencyOf, URGENCY_CLASS, type Urgency } from "@/lib/class-schedule";
import { cn } from "@/lib/utils";

/**
 * Live countdown to an assignment's due date.
 *
 * Same urgency rule as the class countdown, so "soon" means one thing across the
 * whole app. Colour never carries the meaning on its own — each tier brings its
 * own icon and wording, because a red chip reads as "fine" to anyone who can't
 * separate it from the amber one.
 *
 * Ticks once a minute rather than once a second: nothing here is measured in
 * seconds, and a per-second interval on every card in a long list is waste.
 */

const TIER: Record<Urgency, { Icon: typeof Clock; verb: string }> = {
  overdue: { Icon: CircleAlert, verb: "Overdue" },
  imminent: { Icon: AlarmClock, verb: "Due" },
  soon: { Icon: AlarmClock, verb: "Due" },
  near: { Icon: Clock, verb: "Due" },
  later: { Icon: CalendarCheck2, verb: "Due" },
};

export function DueCountdown({
  dueAt,
  /** Already handed in — show the date calmly, with no ticking pressure. */
  settled = false,
  className,
}: {
  dueAt: string | null | undefined;
  settled?: boolean;
  className?: string;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  if (!dueAt) return null;
  const target = Date.parse(dueAt);
  if (!Number.isFinite(target)) return null;

  const absolute = new Date(target).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

  // Once work is submitted, a countdown is just noise — state the date instead.
  if (settled) {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-muted-foreground", className)}>
        <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
        Was due {absolute}
      </span>
    );
  }

  const clock = now ?? target;
  const urgency = urgencyOf(target, clock);
  const { Icon, verb } = TIER[urgency];
  const tone = URGENCY_CLASS[urgency];
  const relative =
    urgency === "overdue"
      ? humanCountdown(target, clock).replace(/^in /, "")
      : humanCountdown(target, clock);

  return (
    <span
      title={absolute}
      className={cn(
        "inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[12px] font-medium transition-opacity",
        tone.chip,
        now === null && "opacity-60",
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>
        {verb} {relative}
      </span>
      <span className="sr-only">({absolute})</span>
    </span>
  );
}
