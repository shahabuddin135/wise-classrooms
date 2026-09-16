"use client";

import { useEffect, useState } from "react";
import { Radio, GraduationCap, Users } from "@/components/icons";
import { getLiveCountsAction } from "@/lib/actions/developer";
import type { LiveActiveCounts } from "@/lib/data/developer";

const POLL_MS = 20_000;

export function LiveCounts({ initial }: { initial: LiveActiveCounts }) {
  const [counts, setCounts] = useState(initial);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let active = true;
    const tick = async () => {
      const res = await getLiveCountsAction();
      if (!active) return;
      if (res.ok) {
        setCounts(res.data);
        setStale(false);
      } else {
        setStale(true);
      }
    };
    const timer = setInterval(tick, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-elev1">
      <div className="mb-4 flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          {!stale ? (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/70" />
          ) : null}
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${stale ? "bg-muted-foreground" : "bg-success"}`} />
        </span>
        <h2 className="text-lg font-semibold tracking-tight">Active now</h2>
        <span className="text-xs text-muted-foreground">last 5 min{stale ? " · reconnecting…" : ""}</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <LivePill Icon={Radio} label="Everyone" value={counts.activeTotal} tone="text-primary bg-primary-soft" />
        <LivePill Icon={GraduationCap} label="Teachers" value={counts.activeTeachers} tone="text-g-green bg-g-green/10" />
        <LivePill Icon={Users} label="Students" value={counts.activeStudents} tone="text-g-blue bg-g-blue/10" />
      </div>
    </section>
  );
}

function LivePill({
  Icon,
  label,
  value,
  tone,
}: {
  Icon: typeof Radio;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="rounded-xl border bg-background/40 p-3 text-center">
      <span className={`mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full ${tone}`}>
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
