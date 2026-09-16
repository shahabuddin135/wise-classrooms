import type { Metadata } from "next";
import { Trophy } from "@/components/icons";
import { getLeaderboard } from "@/lib/data/gamification";
import { getPortalPokeBoard } from "@/lib/data/pokes";
import { PageHeader, Panel, EmptyState } from "@/components/shell/page-header";
import { LeaderboardSection } from "@/components/portal/leaderboard-section";
import { PokeBoard } from "@/components/portal/poke-board";
import { portalContext } from "../portal-context";
import { SECTION_TONE } from "@/lib/ui/tones";

export const metadata: Metadata = { title: "Leaderboard" };

type Props = { params: Promise<{ slug: string }> };

export default async function LeaderboardPage({ params }: Props) {
  const { slug } = await params;
  const ctx = await portalContext(slug);

  const [weekly, allTime, pokeTeachers] = await Promise.all([
    getLeaderboard(ctx.portal.id, "weekly", ctx.isGhost),
    getLeaderboard(ctx.portal.id, "all_time", ctx.isGhost),
    getPortalPokeBoard(ctx.portal.id),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Leaderboard" }])}
        section="leaderboard"
        title="Leaderboard"
        description="XP earned from approved work. Your own progress matters more than your rank."
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {allTime.visible ? (
            <Panel bodyClassName="p-0" tone={SECTION_TONE.leaderboard}>
              <LeaderboardSection weekly={weekly} allTime={allTime} currentUserId={ctx.userId ?? undefined} />
            </Panel>
          ) : (
            <Panel>
              <EmptyState
                icon={<Trophy />}
                tone={SECTION_TONE.leaderboard}
                title="The leaderboard is private"
                description="The class owner has hidden rankings. XP and badges still count on your own progress."
              />
            </Panel>
          )}
        </div>
        {pokeTeachers.length > 0 ? (
          <div>
            <PokeBoard
              portalId={ctx.portal.id}
              teachers={pokeTeachers}
              canPoke={ctx.activeMember && ctx.role === "student"}
              currentUserId={ctx.userId ?? undefined}
              hint={!ctx.activeMember && !ctx.isGhost ? "Join this class to poke your teacher." : null}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
