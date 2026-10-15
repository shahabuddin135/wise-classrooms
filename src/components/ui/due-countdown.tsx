"use client";

import { useEffect, useState } from "react";
import { AlarmClock, CalendarCheck2, CircleAlert, Clock } from "@/components/icons";
import { humanCountdown, urgencyOf, URGENCY_CLASS, type Urgency } from "@/lib/class-schedule";
import { LocalTime } from "@/components/ui/local-time";
import { cn } from "@/lib/utils";

/**
 * Live countdown to an assignment's due date.
 *
 * Same urgency rule as the class countdown, so "soon" means one thing across the
 * whole app, and each tier carries its own icon and wording — colour is never
 * the only signal.
 *
 * Determinism: until the browser clock starts it uses `serverNow` (the request
 * time from the page), so the server render and hydration pass produce the same
 * text. Absolute times go through <LocalTime> for the same reason. It ticks once
 * a minute; nothing here is measured in seconds.
 */

const TIER: Record<Urgency, { Icon: typeof Clock; verb: string }> = {
  overdue: { Icon: CircleAlert, verb: "Overdue" },
  imminent: { Icon: AlarmClock, verb: "Due" },
  soon: { Icon: AlarmClock, verb: "Due" },
  near: { Icon: Clock, verb: "Due" },
  later: { Icon: Clock, verb: "Due" },
};

export function DueCountdown({
  dueAt,
  serverNow,
  settled = false,
  className,
}: {
  dueAt: string | null | undefined;
  /** Request time from the server; the countdown's reference until mount. */
  serverNow: number;
  /** Already handed in — show the date calmly, with no ticking pressure. */
  settled?: boolean;
  className?: string;
}) {
  const [tick, setTick] = useState<number | null>(null);

  useEffect(() => {
    setTick(Date.now());
    const id = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  if (!dueAt) return null;
  const target = Date.parse(dueAt);
  if (!Number.isFinite(target)) return null;

  const now = tick ?? serverNow;

  if (settled) {
    // Handed in: no urgency colour, but a deadline that's still ahead is still
    // useful (resubmissions are often allowed until then), so say how far off.
    const ahead = target > now;
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-[12px] text-muted-foreground", className)}>
        <CalendarCheck2 className="size-3.5 shrink-0" aria-hidden />
        {ahead ? <>Due {humanCountdown(target, now)}</> : <>Was due <LocalTime iso={dueAt} style="date" /></>}
      </span>
    );
  }

  const urgency = urgencyOf(target, now);
  const { Icon, verb } = TIER[urgency];
  const relative = humanCountdown(target, now).replace(/^in /, urgency === "overdue" ? "" : "in ");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[12px] font-medium",
        URGENCY_CLASS[urgency].chip,
        className
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span>
        {verb} {relative}
      </span>
      <span className="sr-only">
        (<LocalTime iso={dueAt} style="full" />)
      </span>
    </span>
  );
}
