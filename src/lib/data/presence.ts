import { createClient } from "@/lib/supabase/server";
import { publicAssetUrl } from "@/lib/storage-url";
import { renderLeaderboardName } from "@/lib/leaderboard-name";
import type { LeaderboardNameMode, MemberRole } from "@/lib/supabase/database.types";

export type PresencePerson = {
  userId: string;
  name: string;
  avatarUrl: string | null;
  isTeacher: boolean;
  isYou: boolean;
};

export type PortalPresence = {
  /** Everyone seen in the last few minutes, teachers first. */
  online: PresencePerson[];
  /** Active members of the classroom, online or not. */
  total: number;
};

/** "Online now" means seen in the last five minutes; the beacon beats every 60s. */
export const PRESENCE_WINDOW_MS = 5 * 60_000;

const EMPTY: PortalPresence = { online: [], total: 0 };

/**
 * Who is in the classroom right now.
 *
 * Read through the caller's own session, so RLS decides what they may see: a
 * member sees co-members, anyone else sees nothing. Names follow the owner's
 * leaderboard name mode for students (D15 — these are minors), while teachers
 * are named in full: a student needs to know which teacher is around.
 *
 * Never throws. Presence is decoration; a classroom page must not fail because
 * a profile row is missing or migration 0013 was never applied.
 */
export async function getPortalPresence(
  portalId: string,
  opts: { nameMode: LeaderboardNameMode; viewerId: string | null; fullNames?: boolean }
): Promise<PortalPresence> {
  try {
    const supabase = await createClient();
    const { data: members } = await supabase
      .from("portal_members")
      .select("user_id, role, nickname")
      .eq("portal_id", portalId)
      .eq("status", "active")
      .returns<{ user_id: string; role: MemberRole; nickname: string | null }[]>();
    if (!members?.length) return EMPTY;

    // The leaderboard nickname is per classroom, so it is on the membership;
    // profiles has no such column (asking for it failed the whole read).
    const byId = new Map(members.map((m) => [m.user_id, m]));
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, last_seen_at")
      .in("id", members.map((m) => m.user_id))
      .gt("last_seen_at", new Date(Date.now() - PRESENCE_WINDOW_MS).toISOString())
      .returns<{ id: string; display_name: string; avatar_url: string | null; last_seen_at: string }[]>();

    const online = (profiles ?? [])
      .map((p) => {
        const member = byId.get(p.id);
        const isTeacher = member?.role === "owner" || member?.role === "admin";
        return {
          userId: p.id,
          name:
            isTeacher || opts.fullNames || p.id === opts.viewerId
              ? p.display_name
              : renderLeaderboardName(opts.nameMode, p.display_name, member?.nickname ?? null),
          avatarUrl: p.avatar_url ? publicAssetUrl(p.avatar_url) : null,
          isTeacher,
          isYou: p.id === opts.viewerId,
        };
      })
      .sort((a, b) => Number(b.isTeacher) - Number(a.isTeacher) || a.name.localeCompare(b.name));

    return { online, total: members.length };
  } catch {
    return EMPTY;
  }
}
