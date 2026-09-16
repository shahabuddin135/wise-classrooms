"use client";

import { useState } from "react";
import { Medal, Trophy } from "@/components/icons";
import { EmptyState } from "@/components/shell/page-header";
import type { Leaderboard } from "@/lib/data/gamification";
import { cn } from "@/lib/utils";

const MEDAL = ["text-g-yellow", "text-muted-foreground", "text-g-red"];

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
                range === r ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {r === "all_time" ? "All time" : "This week"}
            </button>
          ))}
        </div>
        {board.myPosition ? (
          <span className="tabular text-[12px] text-muted-foreground">You&apos;re #{board.myPosition}</span>
        ) : null}
      </div>

      {board.rows.length === 0 ? (
        <EmptyState
          icon={<Trophy />}
          title={range === "weekly" ? "No XP earned this week yet" : "No one has earned XP yet"}
          description="XP comes from approved work."
        />
      ) : (
        <ol className="divide-y">
          {board.rows.map((row, i) => {
            const isMe = currentUserId === row.userId;
            return (
              <li
                key={row.userId}
                className={cn("flex items-center gap-3 px-4 py-2.5 text-[14px]", isMe && "bg-primary-soft/40")}
                aria-current={isMe ? "true" : undefined}
              >
                <span className="flex w-6 shrink-0 justify-center">
                  {i < 3 ? (
                    <Medal className={cn("size-4", MEDAL[i])} aria-label={`Rank ${i + 1}`} />
                  ) : (
                    <span className="tabular text-[13px] text-muted-foreground">{i + 1}</span>
                  )}
                </span>
                <span className={cn("min-w-0 flex-1 truncate", isMe && "font-medium")}>
                  {row.name}
                  {isMe ? <span className="text-muted-foreground"> (you)</span> : null}
                </span>
                <span className="tabular hidden text-[12px] text-muted-foreground sm:inline">Level {row.level}</span>
                <span className="tabular w-20 text-right font-semibold">{row.totalXp} XP</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
