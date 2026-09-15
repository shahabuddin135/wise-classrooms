"use client";

import { useEffect, useState } from "react";
import {
  formatInZone,
  relativeFrom,
  sameWallClock,
  viewerTimeZone,
  zoneLabel,
  type DateStyle,
} from "@/lib/datetime";

/**
 * An instant, shown in the viewer's own timezone.
 *
 * The first render (on the server, and the browser's matching hydration pass)
 * uses `sourceTz` — the zone the class was scheduled in — so the two agree and
 * React has nothing to complain about. After mount it switches to the viewer's
 * zone. When that differs from the source zone, the source time stays one hover
 * away, so "1:00 am (GMT+5)" can always be checked against "8:00 pm UTC".
 */
export function LocalTime({
  iso,
  sourceTz = "UTC",
  style = "datetime",
  showZone = false,
  className,
}: {
  iso: string;
  /** The zone the time was defined in (a portal's class timezone). */
  sourceTz?: string | null;
  style?: DateStyle;
  /** Append the zone label, e.g. "8:00 pm · UTC". */
  showZone?: boolean;
  className?: string;
}) {
  const source = sourceTz || "UTC";
  const [zone, setZone] = useState(source);

  useEffect(() => {
    setZone(viewerTimeZone());
  }, []);

  const text = formatInZone(iso, zone, style);
  const differs = zone !== source && !sameWallClock(iso, zone, source);
  const title = differs
    ? `${formatInZone(iso, source, "datetime")} ${zoneLabel(iso, source)} · ${formatInZone(iso, zone, "datetime")} your time`
    : `${formatInZone(iso, zone, "full")} ${zoneLabel(iso, zone)}`;

  return (
    <time dateTime={iso} title={title} className={className}>
      {text}
      {showZone ? <span className="opacity-70"> · {zoneLabel(iso, zone)}</span> : null}
    </time>
  );
}

/**
 * "5m ago". Renders the calendar date first — stable on server and client —
 * then switches to relative wording after mount and keeps it fresh.
 */
export function RelativeTime({ iso, className }: { iso: string; className?: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const text = now === null ? formatInZone(iso, "UTC", "date") : relativeFrom(iso, now, viewerTimeZone());
  return (
    <time dateTime={iso} title={formatInZone(iso, "UTC", "full") + " UTC"} className={className}>
      {text}
    </time>
  );
}
