"use client";

import { useState } from "react";
import { Medal } from "@/components/icons";
import type { Leaderboard } from "@/lib/data/gamification";

const MEDAL = ["text-g-yellow", "text-muted-foreground", "text-g-red"];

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
      <div role="tablist" className="mb-3 inline-flex rounded-full bg-muted p-1 text-sm">
        {(["all_time", "weekly"] as const).map((r) => (
          <button
            key={r}
            role="tab"
            aria-selected={range === r}
            onClick={() => setRange(r)}
            className={`rounded-full px-4 py-1.5 font-medium transition-colors ${
              range === r ? "bg-card text-foreground shadow-elev1" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {r === "all_time" ? "All time" : "This week"}
          </button>
        ))}
      </div>

      {board.rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
          No one has earned XP yet — be the first!
        </div>
      ) : (
        <ol className="divide-y rounded-2xl border bg-card">
          {board.rows.map((row, i) => {
            const isMe = currentUserId === row.userId;
            return (
              <li key={row.userId} className={`flex items-center gap-3 px-4 py-2.5 text-sm ${isMe ? "bg-primary-soft/50 font-medium" : ""}`}>
                <span className="flex w-6 justify-center">
                  {i < 3 ? <Medal className={`h-4 w-4 ${MEDAL[i]}`} aria-label={`Rank ${i + 1}`} /> : <span className="text-muted-foreground">{i + 1}</span>}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {row.name}
                  {isMe ? " (you)" : ""}
                </span>
                <span className="text-xs text-muted-foreground">Lv {row.level}</span>
                <span className="w-16 text-right font-semibold text-primary">{row.totalXp} XP</span>
              </li>
            );
          })}
        </ol>
      )}
      {board.myPosition && board.myPosition > 20 ? (
        <p className="mt-2 text-center text-xs text-muted-foreground">Your position: #{board.myPosition}</p>
      ) : null}
    </div>
  );
}
