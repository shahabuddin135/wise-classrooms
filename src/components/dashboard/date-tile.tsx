"use client";

import { useEffect, useState } from "react";
import { APP_LOCALE, viewerTimeZone } from "@/lib/datetime";
import { cn } from "@/lib/utils";

function part(iso: string, zone: string, options: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(APP_LOCALE, { ...options, timeZone: zone }).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat(APP_LOCALE, { ...options, timeZone: "UTC" }).format(new Date(iso));
  }
}

/**
 * A day as a small calendar tile: "SUN / 18 / OCT". Rendered first in the zone
 * the time was set in (so server and browser agree), then in the viewer's own,
 * like every other time in the app.
 */
export function DateTile({
  iso,
  sourceTz,
  month = true,
  className,
}: {
  iso: string | null;
  sourceTz: string | null;
  month?: boolean;
  className?: string;
}) {
  const [zone, setZone] = useState(sourceTz || "UTC");
  useEffect(() => setZone(viewerTimeZone()), []);

  const box = cn(
    "flex w-[3.25rem] shrink-0 flex-col items-center justify-center rounded-md bg-muted/70 py-1.5 text-center leading-none",
    className
  );
  if (!iso) {
    return (
      <span className={box} aria-hidden>
        <span className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">No</span>
        <span className="mt-1 text-[11px] font-semibold text-muted-foreground">date</span>
      </span>
    );
  }
  return (
    <time dateTime={iso} className={box}>
      <span className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        {part(iso, zone, { weekday: "short" })}
      </span>
      <span className="tabular mt-1 font-display text-[24px] leading-none font-normal">{part(iso, zone, { day: "numeric" })}</span>
      {month ? (
        <span className="mt-1 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          {part(iso, zone, { month: "short" })}
        </span>
      ) : null}
    </time>
  );
}
