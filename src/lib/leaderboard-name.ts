import type { LeaderboardNameMode } from "@/lib/supabase/database.types";

/**
 * Render a leaderboard name per the portal's privacy mode. Never returns email.
 * - full:          "Ada Lovelace"
 * - first_initial: "Ada L."
 * - nickname:      the member's nickname, falling back to display name
 */
export function renderLeaderboardName(
  mode: LeaderboardNameMode,
  displayName: string,
  nickname: string | null
): string {
  if (mode === "nickname") return nickname?.trim() || displayName;
  if (mode === "first_initial") {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length <= 1) return parts[0] ?? displayName;
    return `${parts[0]} ${parts[parts.length - 1]![0]!.toUpperCase()}.`;
  }
  return displayName;
}
