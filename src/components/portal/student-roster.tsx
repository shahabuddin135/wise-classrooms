"use client";

import { useState } from "react";
import { Users, ChevronDown } from "@/components/icons";
import { cn } from "@/lib/utils";
import type { StudentRoster as Roster, RosterStudent } from "@/lib/data/students";

function initial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

function Avatar({ student, className }: { student: RosterStudent; className?: string }) {
  return (
    <span
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-full bg-primary-soft text-[11px] font-semibold text-primary",
        className
      )}
    >
      {student.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={student.avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        initial(student.displayName)
      )}
    </span>
  );
}

/** Teacher/admin-only: joined-student count, live-active count, and a roster. */
export function StudentRoster({ roster }: { roster: Roster }) {
  const [open, setOpen] = useState(false);
  const { students, total, activeCount } = roster;
  const stack = students.slice(0, 4);

  return (
    <div className="w-full max-w-md">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 rounded-full border bg-card px-3 py-1.5 text-sm shadow-xs transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* Person icon with a live green indicator */}
        <span className="relative shrink-0 text-muted-foreground">
          <Users className="h-4 w-4" aria-hidden />
          {activeCount > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-success ring-2 ring-card" aria-hidden />
          ) : null}
        </span>

        <span className="font-semibold">{total}</span>
        <span className="text-muted-foreground">{total === 1 ? "student" : "students"}</span>

        <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
          <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
          {activeCount} active
        </span>

        {stack.length > 0 ? (
          <span className="ml-auto flex -space-x-2">
            {stack.map((s) => (
              <Avatar key={s.userId} student={s} className="h-6 w-6 ring-2 ring-card" />
            ))}
            {total > stack.length ? (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground ring-2 ring-card">
                +{total - stack.length}
              </span>
            ) : null}
          </span>
        ) : null}

        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open ? (
        <div className="mt-2 rounded-2xl border bg-card p-2 shadow-elev1">
          <div className="flex items-center justify-between px-2 py-1.5">
            <p className="text-sm font-semibold">
              Joined students · {total}
            </p>
            {activeCount > 0 ? (
              <p className="text-xs font-medium text-success">{activeCount} active now</p>
            ) : null}
          </div>
          {students.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">No students have joined yet.</p>
          ) : (
            <ul className="max-h-72 space-y-0.5 overflow-y-auto pr-0.5">
              {students.map((s) => (
                <li key={s.userId} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted">
                  <span className="relative shrink-0">
                    <Avatar student={s} className="h-8 w-8" />
                    {s.isActive ? (
                      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-card" aria-hidden />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.displayName}</span>
                  <span className={cn("text-xs", s.isActive ? "font-medium text-success" : "text-muted-foreground")}>
                    {s.isActive ? "Active" : "Offline"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
