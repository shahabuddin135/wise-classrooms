"use client";

import { useState, useTransition } from "react";
import { Hand, Crown } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { pokeTeacherAction } from "@/lib/actions/pokes";
import type { PokeTeacher } from "@/lib/data/pokes";
import { ToneIcon } from "@/components/ui/tone";
import { cn } from "@/lib/utils";

/** A warm coral: a nudge, not an alarm. */
const POKE_TONE = "tone-15";

function initials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

export function PokeBoard({
  portalId,
  teachers,
  canPoke,
  currentUserId,
  collapsibleAfter,
  hint,
}: {
  portalId: string;
  teachers: PokeTeacher[];
  canPoke: boolean;
  currentUserId?: string;
  /** When set, show only this many rows with a "View all" toggle (mobile). */
  collapsibleAfter?: number;
  /** Line under the list when poking isn't available (e.g. "Join this class to poke your teacher"). */
  hint?: string | null;
}) {
  const [board, setBoard] = useState(teachers);
  const [seen, setSeen] = useState(teachers);
  // Adopt fresh server counts when the page is revalidated.
  if (teachers !== seen) {
    setSeen(teachers);
    setBoard(teachers);
  }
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
      className={cn(POKE_TONE, "overflow-hidden rounded-lg border border-t-[3px] border-t-tone-fill bg-card")}
    >
      <header className="flex items-center justify-between gap-3 border-b bg-tone-soft/50 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <ToneIcon icon={Hand} tone={POKE_TONE} size="sm" />
          <div className="min-w-0">
          <h2 id="poke-heading" className="truncate text-sm font-semibold">
            Poke your teacher
          </h2>
          <p className="truncate text-xs text-muted-foreground">A friendly nudge when you need help</p>
          </div>
        </div>
        {collapses ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {expanded ? "Show less" : `All ${board.length}`}
          </button>
        ) : null}
      </header>
      <ul className="divide-y">
        {visible.map((t, i) => {
          const isLeader = !!leader && leader.pokes > 0 && t.userId === leader.userId;
          return (
            <li key={t.userId} className="flex items-center gap-3 px-4 py-2.5">
              <span className="tone-285 flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-tone-soft text-[12px] font-bold text-tone ring-1 ring-tone-line">
                {t.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.avatarUrl} alt="" className="size-full object-cover" />
                ) : (
                  initials(t.displayName)
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-[14px] font-medium">
                  <span className="truncate">{t.displayName}</span>
                  {isLeader ? <Crown className="tone-85 size-3.5 shrink-0 text-tone" aria-label="Most poked" /> : null}
                </p>
                <p className="tabular text-[12px] text-muted-foreground">
                  {t.pokes} {t.pokes === 1 ? "poke" : "pokes"}
                </p>
              </div>
              {canPoke && t.userId !== currentUserId ? (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => poke(t)}
                  disabled={pending && busyId === t.userId}
                  aria-label={`Poke ${t.displayName}`}
                >
                  <Hand aria-hidden /> Poke
                </Button>
              ) : (
                <span className="tabular text-[12px] text-muted-foreground">#{i + 1}</span>
              )}
            </li>
          );
        })}
      </ul>
      {hint ? <p className="border-t px-4 py-2.5 text-[12px] text-muted-foreground">{hint}</p> : null}
    </section>
  );
}
