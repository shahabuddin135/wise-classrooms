import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth/permissions";
import { levelForXp, type LevelInfo } from "@/lib/levels";
import { renderLeaderboardName } from "@/lib/leaderboard-name";
import type { LeaderboardNameMode } from "@/lib/supabase/database.types";

export type Progress = { totalXp: number; level: LevelInfo; badgeCount: number };

/** GAME-01 — the caller's XP / level / badge count in a portal. */
export const getProgress = cache(async (portalId: string): Promise<Progress | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();

  const { data: total } = await supabase
    .from("leaderboard_totals")
    .select("total_xp")
    .eq("portal_id", portalId)
    .eq("user_id", user.id)
    .maybeSingle<{ total_xp: number }>();
  const { count } = await supabase
    .from("user_badges")
    .select("id", { count: "exact", head: true })
    .eq("portal_id", portalId)
    .eq("user_id", user.id);

  const totalXp = total?.total_xp ?? 0;
  return { totalXp, level: levelForXp(totalXp), badgeCount: count ?? 0 };
});

export type EarnedBadge = {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  awarded_at: string;
};

/** GAME-02 — the caller's earned badges. */
export async function getUserBadges(portalId: string): Promise<EarnedBadge[]> {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();

  const { data: earned } = await supabase
    .from("user_badges")
    .select("badge_id, awarded_at")
    .eq("portal_id", portalId)
    .eq("user_id", user.id)
    .returns<{ badge_id: string; awarded_at: string }[]>();
  if (!earned?.length) return [];

  const { data: badges } = await supabase
    .from("badges")
    .select("id, name, description, icon")
    .in("id", earned.map((e) => e.badge_id))
    .returns<{ id: string; name: string; description: string | null; icon: string | null }[]>();
  const byId = new Map((badges ?? []).map((b) => [b.id, b]));

  return earned
    .map((e) => {
      const b = byId.get(e.badge_id);
      return b ? { ...b, awarded_at: e.awarded_at } : null;
    })
    .filter((x): x is EarnedBadge => x !== null);
}

export type LeaderboardRow = {
  userId: string;
  name: string;
  totalXp: number;
  level: number;
  badgeCount: number;
};
export type Leaderboard = {
  visible: boolean;
  range: "weekly" | "all_time";
  rows: LeaderboardRow[];
  myPosition: number | null;
};

/** GAME-03 — leaderboard honoring visibility + name mode. Never exposes email. */
export async function getLeaderboard(
  portalId: string,
  range: "weekly" | "all_time",
  ghost = false
): Promise<Leaderboard> {
  const admin = createAdminClient();
  const { data: portal } = await admin
    .from("portals")
    .select("leaderboard_visibility, leaderboard_name_mode")
    .eq("id", portalId)
    .maybeSingle<{
      leaderboard_visibility: "everyone" | "members" | "hidden";
      leaderboard_name_mode: LeaderboardNameMode;
    }>();
  if (!portal || portal.leaderboard_visibility === "hidden") {
    return { visible: false, range, rows: [], myPosition: null };
  }

  const user = await getUser();
  if (portal.leaderboard_visibility === "members" && !ghost) {
    if (!user) return { visible: false, range, rows: [], myPosition: null };
    const { data: m } = await admin
      .from("portal_members")
      .select("status")
      .eq("portal_id", portalId)
      .eq("user_id", user.id)
      .maybeSingle<{ status: string }>();
    if (!m || m.status !== "active") return { visible: false, range, rows: [], myPosition: null };
  }

  // Totals (admin-computed so RLS on other users' rows doesn't block the board).
  const totals = new Map<string, number>();
  if (range === "all_time") {
    const { data } = await admin
      .from("leaderboard_totals")
      .select("user_id, total_xp")
      .eq("portal_id", portalId)
      .returns<{ user_id: string; total_xp: number }[]>();
    for (const r of data ?? []) totals.set(r.user_id, r.total_xp);
  } else {
    const weekStart = new Date();
    const day = (weekStart.getUTCDay() + 6) % 7; // Monday = 0
    weekStart.setUTCDate(weekStart.getUTCDate() - day);
    weekStart.setUTCHours(0, 0, 0, 0);
    const { data } = await admin
      .from("xp_events")
      .select("user_id, amount, created_at")
      .eq("portal_id", portalId)
      .gte("created_at", weekStart.toISOString())
      .returns<{ user_id: string; amount: number; created_at: string }[]>();
    for (const e of data ?? []) totals.set(e.user_id, (totals.get(e.user_id) ?? 0) + e.amount);
  }

  const userIds = Array.from(totals.keys());
  if (userIds.length === 0) return { visible: true, range, rows: [], myPosition: null };

  const [{ data: profiles }, { data: members }, { data: badges }, { data: allTotals }] =
    await Promise.all([
      admin.from("profiles").select("id, display_name").in("id", userIds)
        .returns<{ id: string; display_name: string }[]>(),
      admin.from("portal_members").select("user_id, nickname").eq("portal_id", portalId).in("user_id", userIds)
        .returns<{ user_id: string; nickname: string | null }[]>(),
      admin.from("user_badges").select("user_id").eq("portal_id", portalId).in("user_id", userIds)
        .returns<{ user_id: string }[]>(),
      admin.from("leaderboard_totals").select("user_id, total_xp").eq("portal_id", portalId).in("user_id", userIds)
        .returns<{ user_id: string; total_xp: number }[]>(),
    ]);

  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  const nickById = new Map((members ?? []).map((m) => [m.user_id, m.nickname]));
  const totalById = new Map((allTotals ?? []).map((t) => [t.user_id, t.total_xp]));
  const badgeCount = new Map<string, number>();
  for (const b of badges ?? []) badgeCount.set(b.user_id, (badgeCount.get(b.user_id) ?? 0) + 1);

  const ranked = userIds
    .map((id) => ({
      userId: id,
      name: renderLeaderboardName(
        portal.leaderboard_name_mode,
        nameById.get(id) ?? "Member",
        nickById.get(id) ?? null
      ),
      totalXp: totals.get(id) ?? 0,
      level: levelForXp(totalById.get(id) ?? 0).level,
      badgeCount: badgeCount.get(id) ?? 0,
    }))
    .sort((a, b) => b.totalXp - a.totalXp);

  const myIndex = user ? ranked.findIndex((r) => r.userId === user.id) : -1;
  return {
    visible: true,
    range,
    rows: ranked.slice(0, 20),
    myPosition: myIndex >= 0 ? myIndex + 1 : null,
  };
}
