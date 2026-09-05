"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Route } from "lucide-react";
import type { ClassSessionView } from "@/lib/class-schedule";
import { ClassCalendar } from "./class-calendar";
import { ClassRoadmap } from "./class-roadmap";
import { cn } from "@/lib/utils";

/**
 * Two ways to read the same schedule, behind a segmented control.
 *
 * Roadmap is the default because it answers "where are we in the course" — the
 * question a student actually has. The calendar answers "what's on the 14th",
 * which matters less often but matters a lot when it does.
 *
 * The choice is remembered per browser: someone who thinks in calendars
 * shouldn't have to re-pick it every visit.
 */

const VIEWS = [
  { id: "roadmap", label: "Roadmap", Icon: Route },
  { id: "calendar", label: "Calendar", Icon: CalendarDays },
] as const;

type ViewId = (typeof VIEWS)[number]["id"];
const STORAGE_KEY = "wp-class-view";

export function ClassViews({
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
  const [view, setView] = useState<ViewId>("roadmap");

  // Read the remembered choice after mount so the server and client agree on
  // the first paint.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "calendar" || saved === "roadmap") setView(saved);
    } catch {
      /* private mode / storage blocked — the default is fine */
    }
  }, []);

  function choose(next: ViewId) {
    setView(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="Schedule view"
        className="mb-3.5 inline-flex rounded-full bg-muted p-1"
      >
        {VIEWS.map(({ id, label, Icon }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={view === id}
            aria-controls={`class-view-${id}`}
            onClick={() => choose(id)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
              view === id
                ? "bg-card text-foreground shadow-elev1"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <div id={`class-view-${view}`} role="tabpanel">
        {view === "roadmap" ? (
          <ClassRoadmap
            sessions={sessions}
            joinLeadMinutes={joinLeadMinutes}
            manageMode={manageMode}
            onEditSession={onEditSession}
          />
        ) : (
          <ClassCalendar
            sessions={sessions}
            joinLeadMinutes={joinLeadMinutes}
            manageMode={manageMode}
            onAddOnDate={onAddOnDate}
            onEditSession={onEditSession}
          />
        )}
      </div>
    </div>
  );
}
