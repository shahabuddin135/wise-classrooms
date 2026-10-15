"use client";

import { useState } from "react";
import { Medal, Star, Trophy } from "@/components/icons";
import { EmptyState } from "@/components/shell/page-header";
import { ToneBadge } from "@/components/ui/tone";
import type { Leaderboard } from "@/lib/data/gamification";
import { SECTION_TONE, personTone } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";

/**
 * Gold, silver and bronze for the top three: a solid medal, a tinted row. The
 * rank number is still written out for screen readers and for anyone who does
 * not tell those colours apart.
 */
const PODIUM = [
  { tone: "tone-gold", row: "bg-tone-soft/70" },
  { tone: "tone-neutral", row: "bg-tone-soft/60" },
  { tone: "tone-neutral", row: "bg-tone-soft/50" },
] as const;

/** Ranked XP table with an all-time / this-week switch. Renders flush inside a Panel. */
export function LeaderboardSection({
  weekly,
  allTime,
  currentUserId,
}: {
  weekly: Leaderboard;
  allTime: Leaderboard;
  currentUserId?: string;
}) {
  const [range, setRange] = useState<"all_time" | "weekly">("all_time");
  const board = range === "weekly" ? weekly : allTime;

  return (
    <div>
      <div className="flex items-center justify-between gap-3 border-b px-4 py-2">
        <div role="tablist" aria-label="Leaderboard range" className="inline-flex rounded-md bg-muted p-0.5">
          {(["all_time", "weekly"] as const).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              onClick={() => setRange(r)}
              className={cn(
                "rounded px-2.5 py-1 text-[13px] font-medium transition-colors",
                range === r ? "bg-card text-tone shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {r === "all_time" ? "All time" : "This week"}
            </button>
          ))}
        </div>
        {board.myPosition ? (
          <ToneBadge tone={SECTION_TONE.leaderboard} icon={Trophy} solid>
            You&apos;re #{board.myPosition}
          </ToneBadge>
        ) : null}
      </div>

      {board.rows.length === 0 ? (
        <EmptyState
          icon={<Trophy />}
          tone={SECTION_TONE.leaderboard}
          title={range === "weekly" ? "No XP earned this week yet" : "No one has earned XP yet"}
          description="XP comes from approved work."
        />
      ) : (
        <ol className="divide-y">
          {board.rows.map((row, i) => {
            const isMe = currentUserId === row.userId;
            const podium = PODIUM[i];
            return (
              <li
                key={row.userId}
                className={cn(
                  podium?.tone ?? SECTION_TONE.leaderboard,
                  "flex items-center gap-3 border-l-[3px] px-4 py-2.5 text-[14px]",
                  podium ? ["border-l-tone-fill", podium.row] : "border-l-transparent",
                  isMe && "bg-primary-soft/60 ring-1 ring-primary/30 ring-inset"
                )}
                aria-current={isMe ? "true" : undefined}
              >
                <span className="flex w-8 shrink-0 justify-center">
                  {podium ? (
                    <span className="flex size-7 items-center justify-center rounded-full bg-tone-fill text-tone-on-fill shadow-sm">
                      <Medal className="size-4" aria-hidden />
                      <span className="sr-only">Rank {i + 1}</span>
                    </span>
                  ) : (
                    <span className="tabular text-[13px] font-semibold text-muted-foreground">{i + 1}</span>
                  )}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    personTone(row.userId),
                    "flex size-7 shrink-0 items-center justify-center rounded-full bg-tone-soft text-[11px] font-bold text-tone"
                  )}
                >
                  {row.name.trim().charAt(0).toUpperCase() || "?"}
                </span>
                <span className={cn("min-w-0 flex-1 truncate", (isMe || podium) && "font-semibold")}>
                  {row.name}
                  {isMe ? <span className="font-medium text-primary"> (you)</span> : null}
                </span>
                <span className="hidden sm:inline">
                  <ToneBadge tone="tone-neutral">Level {row.level}</ToneBadge>
                </span>
                <span className={cn(SECTION_TONE.leaderboard, "tabular inline-flex w-24 items-center justify-end gap-1 font-bold text-tone")}>
                  <Star className="size-3.5" aria-hidden />
                  {row.totalXp} XP
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
