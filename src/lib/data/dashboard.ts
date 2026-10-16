import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicAssetUrl } from "@/lib/storage-url";
import { renderLeaderboardName } from "@/lib/leaderboard-name";
import { PRESENCE_WINDOW_MS } from "@/lib/data/presence";
import { latestActivity, tallySubmissions, type ActivityItem, type SubmissionTally } from "@/lib/dashboard";
import type { LeaderboardNameMode, MemberRole, SubmissionStatus } from "@/lib/supabase/database.types";

/**
 * Reads for the classroom overview's cards (members, due soon, recent
 * activity). Each goes through the viewer's own session, so RLS decides what
 * they may see; a developer in ghost view reads published things only. None of
 * them throws: a card with nothing to show says so rather than failing the page.
 */

async function reader(ghost: boolean) {
  return ghost ? createAdminClient() : await createClient();
}

/** Now, without milliseconds: a PostgREST `.or` filter splits on "." (see the presence route). */
const nowForFilter = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

type Profile = { id: string; display_name: string; avatar_url: string | null; last_seen_at: string | null };

export type MemberFace = { userId: string; name: string; avatarUrl: string | null; online: boolean; isTeacher: boolean };

export type MemberSummary = {
  students: number;
  teachers: number;
  online: number;
  /** A few faces for the card, people online first. */
  faces: MemberFace[];
};

/**
 * Who is in the classroom, for the members card. Students are named by the
 * owner's leaderboard rule (D15) unless the viewer is a teacher; teachers are
 * always named in full. Null when the viewer may not see the member list (a
 * visitor), so the card can fall back to a bare count.
 */
export async function getMemberSummary(
  portalId: string,
  opts: { nameMode: LeaderboardNameMode; viewerId: string | null; fullNames: boolean; ghost?: boolean; faces?: number }
): Promise<MemberSummary | null> {
  try {
    const supabase = await reader(!!opts.ghost);
    const { data: members } = await supabase
      .from("portal_members")
      .select("user_id, role, nickname")
      .eq("portal_id", portalId)
      .eq("status", "active")
      .limit(2000)
      .returns<{ user_id: string; role: MemberRole; nickname: string | null }[]>();
    if (!members?.length) return null;

    // The leaderboard nickname is per classroom, so it lives on the membership.
    const byId = new Map(members.map((m) => [m.user_id, m]));
    const teachers = members.filter((m) => m.role !== "student").length;
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, last_seen_at")
      .in("id", members.map((m) => m.user_id))
      .returns<Profile[]>();

    const since = Date.now() - PRESENCE_WINDOW_MS;
    const people: MemberFace[] = (profiles ?? []).map((p) => {
      const member = byId.get(p.id);
      const isTeacher = member?.role !== "student";
      return {
        userId: p.id,
        name:
          isTeacher || opts.fullNames || p.id === opts.viewerId
            ? p.display_name
            : renderLeaderboardName(opts.nameMode, p.display_name, member?.nickname ?? null),
        avatarUrl: p.avatar_url ? publicAssetUrl(p.avatar_url) : null,
        online: !!p.last_seen_at && Date.parse(p.last_seen_at) >= since,
        isTeacher,
      };
    });
    people.sort(
      (a, b) =>
        Number(b.online) - Number(a.online) ||
        Number(!!b.avatarUrl) - Number(!!a.avatarUrl) ||
        Number(b.isTeacher) - Number(a.isTeacher) ||
        a.name.localeCompare(b.name)
    );

    return {
      students: members.length - teachers,
      teachers,
      online: people.filter((p) => p.online).length,
      faces: people.slice(0, opts.faces ?? 6),
    };
  } catch {
    return null;
  }
}

/**
 * Submission counts for the assignments on the teacher's due list. Students'
 * rows are theirs alone, so a student never needs (or gets) this.
 */
export async function getSubmissionTallies(portalId: string, assignmentIds: string[]): Promise<Map<string, SubmissionTally>> {
  if (assignmentIds.length === 0) return new Map();
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("submissions")
      .select("assignment_id, status")
      .eq("portal_id", portalId)
      .in("assignment_id", assignmentIds)
      .limit(5000)
      .returns<{ assignment_id: string; status: SubmissionStatus }[]>();
    return tallySubmissions(data ?? []);
  } catch {
    return new Map();
  }
}

const REVIEW_VERB: Partial<Record<SubmissionStatus, string>> = {
  approved: "Your work was approved:",
  needs_changes: "Changes asked on",
  rejected: "Not accepted:",
};

/**
 * What happened lately, newest first. A teacher sees hand-ins and new members
 * as well as what was posted; a student sees what was posted and what came
 * back on their own work. Drafts and scheduled posts never appear.
 */
export async function getRecentActivity(
  portalId: string,
  opts: { slug: string; isAdmin: boolean; ghost: boolean; viewerId: string | null; limit?: number }
): Promise<ActivityItem[]> {
  try {
    const supabase = await reader(opts.ghost);
    const base = `/p/${opts.slug}`;
    const nowIso = nowForFilter();
    const teacher = opts.isAdmin && !opts.ghost;
    const student = !opts.isAdmin && !opts.ghost && !!opts.viewerId;

    const [announcements, assignments, media, submissions, joins, reviews] = await Promise.all([
      supabase
        .from("announcements")
        .select("id, title, publish_at, created_at")
        .eq("portal_id", portalId)
        .eq("status", "published")
        .or(`publish_at.is.null,publish_at.lte.${nowIso}`)
        .order("created_at", { ascending: false })
        .limit(3)
        .returns<{ id: string; title: string; publish_at: string | null; created_at: string }[]>(),
      supabase
        .from("assignments")
        .select("id, title, published_at")
        .eq("portal_id", portalId)
        .in("status", ["published", "closed"])
        .not("published_at", "is", null)
        .order("published_at", { ascending: false })
        .limit(3)
        .returns<{ id: string; title: string; published_at: string }[]>(),
      supabase
        .from("media_items")
        .select("id, title, created_at")
        .eq("portal_id", portalId)
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(2)
        .returns<{ id: string; title: string; created_at: string }[]>(),
      teacher
        ? supabase
            .from("submissions")
            .select("id, assignment_id, student_id, current_version, submitted_at")
            .eq("portal_id", portalId)
            .neq("status", "draft")
            .not("submitted_at", "is", null)
            .order("submitted_at", { ascending: false })
            .limit(6)
            .returns<{ id: string; assignment_id: string; student_id: string; current_version: number; submitted_at: string }[]>()
        : Promise.resolve({ data: [] as { id: string; assignment_id: string; student_id: string; current_version: number; submitted_at: string }[] }),
      teacher
        ? supabase
            .from("portal_members")
            .select("user_id, joined_at")
            .eq("portal_id", portalId)
            .eq("role", "student")
            .eq("status", "active")
            .not("joined_at", "is", null)
            .order("joined_at", { ascending: false })
            .limit(3)
            .returns<{ user_id: string; joined_at: string }[]>()
        : Promise.resolve({ data: [] as { user_id: string; joined_at: string }[] }),
      student
        ? supabase
            .from("submissions")
            .select("id, assignment_id, status, reviewed_at")
            .eq("portal_id", portalId)
            .eq("student_id", opts.viewerId!)
            .not("reviewed_at", "is", null)
            .order("reviewed_at", { ascending: false })
            .limit(3)
            .returns<{ id: string; assignment_id: string; status: SubmissionStatus; reviewed_at: string }[]>()
        : Promise.resolve({ data: [] as { id: string; assignment_id: string; status: SubmissionStatus; reviewed_at: string }[] }),
    ]);

    // Names for the people and assignments mentioned, in one read each.
    const subs = submissions.data ?? [];
    const joined = joins.data ?? [];
    const reviewed = (reviews.data ?? []).filter((r) => REVIEW_VERB[r.status]);
    const peopleIds = [...new Set([...subs.map((s) => s.student_id), ...joined.map((j) => j.user_id)])];
    const assignmentIds = [...new Set([...subs.map((s) => s.assignment_id), ...reviewed.map((r) => r.assignment_id)])];
    const [profiles, titles] = await Promise.all([
      peopleIds.length
        ? supabase.from("profiles").select("id, display_name, avatar_url").in("id", peopleIds).returns<{ id: string; display_name: string; avatar_url: string | null }[]>()
        : Promise.resolve({ data: [] as { id: string; display_name: string; avatar_url: string | null }[] }),
      assignmentIds.length
        ? supabase.from("assignments").select("id, title").in("id", assignmentIds).returns<{ id: string; title: string }[]>()
        : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    ]);
    const person = new Map((profiles.data ?? []).map((p) => [p.id, p]));
    const title = new Map((titles.data ?? []).map((t) => [t.id, t.title]));

    const items: ActivityItem[] = [
      ...subs.map((s) => ({
        id: `submission:${s.id}:${s.current_version}`,
        kind: "submission" as const,
        actor: person.get(s.student_id)?.display_name ?? "A student",
        avatarUrl: publicAssetUrl(person.get(s.student_id)?.avatar_url ?? null),
        verb: s.current_version > 1 ? "resubmitted" : "submitted",
        object: title.get(s.assignment_id) ?? "an assignment",
        at: s.submitted_at,
        href: `${base}/a/${s.assignment_id}/review`,
      })),
      ...joined.map((j) => ({
        id: `member:${j.user_id}`,
        kind: "member" as const,
        actor: person.get(j.user_id)?.display_name ?? "A student",
        avatarUrl: publicAssetUrl(person.get(j.user_id)?.avatar_url ?? null),
        verb: "joined the class",
        object: null,
        at: j.joined_at,
        href: `${base}/members`,
      })),
      ...reviewed.map((r) => ({
        id: `review:${r.id}:${r.reviewed_at}`,
        kind: "review" as const,
        actor: null,
        avatarUrl: null,
        verb: REVIEW_VERB[r.status]!,
        object: title.get(r.assignment_id) ?? "your work",
        at: r.reviewed_at,
        href: `${base}/a/${r.assignment_id}`,
      })),
      ...(announcements.data ?? []).map((a) => ({
        id: `announcement:${a.id}`,
        kind: "announcement" as const,
        actor: null,
        avatarUrl: null,
        verb: "New announcement:",
        object: a.title,
        at: a.publish_at ?? a.created_at,
        href: `${base}/announcements`,
      })),
      ...(assignments.data ?? []).map((a) => ({
        id: `assignment:${a.id}`,
        kind: "assignment" as const,
        actor: null,
        avatarUrl: null,
        verb: "New assignment:",
        object: a.title,
        at: a.published_at,
        href: `${base}/a/${a.id}`,
      })),
      ...(media.data ?? []).map((m) => ({
        id: `media:${m.id}`,
        kind: "media" as const,
        actor: null,
        avatarUrl: null,
        verb: "Added to media:",
        object: m.title,
        at: m.created_at,
        href: `${base}/media`,
      })),
    ];
    return latestActivity(items, opts.limit ?? 4);
  } catch {
    return [];
  }
}

/** How many announcements are out, and the newest one's title, for the tile. */
export async function getAnnouncementSummary(
  portalId: string,
  ghost: boolean
): Promise<{ total: number; latest: string | null }> {
  try {
    const supabase = await reader(ghost);
    const { data, count } = await supabase
      .from("announcements")
      .select("title", { count: "exact" })
      .eq("portal_id", portalId)
      .eq("status", "published")
      .or(`publish_at.is.null,publish_at.lte.${nowForFilter()}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .returns<{ title: string }[]>();
    return { total: count ?? 0, latest: data?.[0]?.title ?? null };
  } catch {
    return { total: 0, latest: null };
  }
}
