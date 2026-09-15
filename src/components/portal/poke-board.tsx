"use client";

import { useState, useTransition } from "react";
import { Hand, Crown } from "@/components/icons";
import { toast } from "@/components/ui/toast";
import { pokeTeacherAction } from "@/lib/actions/pokes";
import type { PokeTeacher } from "@/lib/data/pokes";

function initials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

export function PokeBoard({
  portalId,
  teachers,
  canPoke,
  currentUserId,
  collapsibleAfter,
}: {
  portalId: string;
  teachers: PokeTeacher[];
  canPoke: boolean;
  currentUserId?: string;
  /** When set, show only this many rows with a "View all" toggle (mobile). */
  collapsibleAfter?: number;
}) {
  const [board, setBoard] = useState(teachers);
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  if (board.length === 0) return null;

  const collapses = typeof collapsibleAfter === "number" && board.length > collapsibleAfter;
  const visible = collapses && !expanded ? board.slice(0, collapsibleAfter) : board;

  function resort(list: PokeTeacher[]): PokeTeacher[] {
    return [...list].sort((a, b) => b.pokes - a.pokes || a.displayName.localeCompare(b.displayName));
  }

  function poke(teacher: PokeTeacher) {
    if (pending) return;
    setBusyId(teacher.userId);
    // Optimistic bump.
    setBoard((prev) =>
      resort(prev.map((t) => (t.userId === teacher.userId ? { ...t, pokes: t.pokes + 1 } : t)))
    );
    start(async () => {
      const res = await pokeTeacherAction(portalId, teacher.userId);
      setBusyId(null);
      if (res.ok) {
        setBoard((prev) =>
          resort(prev.map((t) => (t.userId === teacher.userId ? { ...t, pokes: res.data.pokes } : t)))
        );
      } else {
        // Revert the optimistic bump.
        setBoard((prev) =>
          resort(
            prev.map((t) => (t.userId === teacher.userId ? { ...t, pokes: Math.max(0, t.pokes - 1) } : t))
          )
        );
        toast(res.message, "error");
      }
    });
  }

  const leader = board[0];

  return (
    <section
      aria-labelledby="poke-heading"
      className="rounded-lg border bg-card p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center gap-2">
        <Hand className="h-5 w-5 text-g-blue" aria-hidden />
        <h2 id="poke-heading" className="text-lg font-semibold tracking-tight">
          Poke your teacher
        </h2>
        {collapses ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="ml-auto rounded-full px-2.5 py-1 text-sm font-semibold text-primary hover:bg-primary-soft"
          >
            {expanded ? "Show less" : `View all (${board.length})`}
          </button>
        ) : null}
      </div>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {visible.map((t, i) => {
          const isLeader = !!leader && leader.pokes > 0 && t.userId === leader.userId;
          return (
            <li
              key={t.userId}
              className="flex items-center gap-3 px-3 py-2.5"
            >
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-sm font-semibold text-primary">
                {t.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials(t.displayName)
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate font-medium">
                  {t.displayName}
                  {isLeader ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                      <Crown className="h-3 w-3" aria-hidden /> Most poked
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t.pokes} {t.pokes === 1 ? "poke" : "pokes"}
                </p>
              </div>
              {canPoke && t.userId !== currentUserId ? (
                <button
                  type="button"
                  onClick={() => poke(t)}
                  disabled={pending && busyId === t.userId}
                  aria-label={`Poke ${t.displayName}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-sm font-semibold text-primary-foreground shadow-elev1 transition-transform hover:brightness-105 active:scale-95 disabled:opacity-60"
                >
                  <Hand className="h-4 w-4" aria-hidden /> Poke
                </button>
              ) : (
                <span className="text-xs font-medium text-muted-foreground">#{i + 1}</span>
              )}
            </li>
          );
        })}
      </ul>
      {!canPoke ? (
        <p className="mt-3 text-xs text-muted-foreground">Join this class to poke your teacher.</p>
      ) : null}
    </section>
  );
}
