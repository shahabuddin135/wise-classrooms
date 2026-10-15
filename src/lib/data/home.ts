import "server-only";
import { getSchedule, toSessionViews } from "@/lib/data/schedule";
import { pageAssignments, reviewQueueCount } from "@/lib/data/assignments";
import { getPickUp, type PickUpItem } from "@/lib/data/pick-up";
import { feesAvailable, getFeePlan, overviewFees } from "@/lib/data/fees";
import { weekFacts } from "@/lib/data/week";
import { annotateSchedule } from "@/lib/class-schedule";
import { formatInZone } from "@/lib/datetime";
import type { MemberRole } from "@/lib/supabase/database.types";
import type { PortalPublic } from "@/lib/data/portals";

/**
 * The account home (/me, P21): what is next across every classroom, worked out
 * by the same getPickUp() each classroom's overview uses, so the two can never
 * disagree. Capped at 12 classrooms; one that fails to load still gets its
 * card, just without a "next" line.
 */

export type HomeItem = PickUpItem & { classroom: string };
export type HomeClassroom = { portalId: string; next: { label: string; live: boolean } | null };

const MAX_CLASSROOMS = 12;
const MAX_ITEMS = 8;

export async function getHome(
  mine: { portal: PortalPublic; role: MemberRole }[],
  userId: string,
  now: number = Date.now()
): Promise<{ items: HomeItem[]; next: Map<string, HomeClassroom["next"]> }> {
  const next = new Map<string, HomeClassroom["next"]>();
  const results = await Promise.all(
    mine.slice(0, MAX_CLASSROOMS).map(async ({ portal, role }) => {
      try {
        const isAdmin = role === "owner" || role === "admin";
        const isStudent = role === "student";
        const [schedule, assignments, reviewCount] = await Promise.all([
          getSchedule(portal.id),
          isStudent ? pageAssignments(portal.id, { pageSize: 12 }) : Promise.resolve({ items: [] }),
          isAdmin ? reviewQueueCount(portal.id) : Promise.resolve(undefined),
        ]);
        const annotated = annotateSchedule(toSessionViews(schedule.sessions, schedule.settings), now);
        const upcoming = annotated.find((s) => s.phase === "live") ?? annotated.find((s) => s.phase === "next");
        next.set(
          portal.id,
          upcoming
            ? { live: upcoming.phase === "live", label: upcoming.phase === "live" ? `Live now: ${upcoming.title}` : `Next class ${formatInZone(upcoming.starts_at, schedule.settings.timezone, "datetime")}` }
            : null
        );
        const fees = await overviewFees({ portalId: portal.id, userId, isStudent, isAdmin, timeZone: schedule.settings.timezone });
        const items = await getPickUp({
          portalId: portal.id,
          slug: portal.slug,
          isAdmin,
          isStudent,
          isGhost: false,
          sessions: annotated,
          assignments: assignments.items,
          joinLeadMinutes: schedule.settings.joinLeadMinutes,
          timeZone: schedule.settings.timezone,
          reviewCount,
          serverNow: now,
          fees,
        });
        return items.map((i) => ({ ...i, id: `${portal.id}:${i.id}`, classroom: portal.name }));
      } catch {
        return [] as HomeItem[];
      }
    })
  );

  // Urgent things first, from every classroom, then the rest in each
  // classroom's own order. Recommendations stay on each classroom's overview,
  // where they can be put away; this list is for obligations.
  const all = results.flat().filter((i) => i.kind !== "tip");
  const items = [...all.filter((i) => i.urgent), ...all.filter((i) => !i.urgent)].slice(0, MAX_ITEMS);
  return { items, next };
}

/**
 * What a teacher's classroom still needs to get going (P21): students, a fee
 * plan, this week's notes. Feeds getPickUp's recommendations on the overview.
 */
export async function teacherSetup(portalId: string, timeZone: string | null) {
  const [facts, available, plan] = await Promise.all([weekFacts(portalId, timeZone), feesAvailable(portalId), getFeePlan(portalId)]);
  return {
    students: facts.students,
    hasFeePlan: available ? !!plan : null,
    notes: facts.notesSent === null ? null : { sent: facts.notesSent, weekStart: facts.weekStart },
  };
}
