import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, GraduationCap, Lock, Plus } from "@/components/icons";
import { getUser } from "@/lib/auth/permissions";
import { listMyPortals } from "@/lib/data/portals";
import { publicAssetUrl } from "@/lib/storage-url";
import { portalHref } from "@/lib/portal-nav";
import { Button } from "@/components/ui/button";
import { ToneBadge } from "@/components/ui/tone";
import { personTone } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import { UserCog } from "@/components/icons";
import { PageHeader, Panel, EmptyState } from "@/components/shell/page-header";
import { PortalMark } from "@/components/shell/portal-sidebar";
import { JoinClass } from "./join-class";

export const metadata: Metadata = { title: "Classrooms" };

const ROLE_ORDER = { owner: 0, admin: 1, student: 2 } as const;

export default async function ClassroomsPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/me");

  const mine = (await listMyPortals()).sort(
    (a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.portal.name.localeCompare(b.portal.name)
  );

  return (
    <>
      <PageHeader
        crumbs={[]}
        icon={GraduationCap}
        tone="tone-259"
        title="Classrooms"
        description="Every class you teach or take."
        actions={
          <Button asChild size="sm">
            <Link href="/portals/new">
              <Plus aria-hidden /> New classroom
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <Panel
            title={`${mine.length} classroom${mine.length === 1 ? "" : "s"}`}
            tone="tone-259"
            icon={GraduationCap}
            bodyClassName="p-0"
          >
            {mine.length === 0 ? (
              <EmptyState
                icon={<GraduationCap />}
                tone="tone-259"
                title="No classrooms yet"
                description="Open the link your teacher shared to join a class, or create your own."
              />
            ) : (
              <ul className="divide-y">
                {mine.map(({ portal, role }) => (
                  <li
                    key={portal.id}
                    className={cn(personTone(portal.slug), "relative border-l-[3px] border-l-tone-fill transition-colors hover:bg-tone-soft/50")}
                  >
                    <div className="flex items-center gap-3 px-4 py-3">
                      <PortalMark
                        portal={{
                          slug: portal.slug,
                          name: portal.name,
                          iconUrl: portal.icon_path ? publicAssetUrl(portal.icon_path) : null,
                          emoji: portal.icon,
                        }}
                        className="size-10 text-base"
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={portalHref(portal.slug)}
                          className="font-semibold outline-none after:absolute after:inset-0 hover:text-tone focus-visible:underline"
                        >
                          {portal.name}
                        </Link>
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-muted-foreground">
                          {portal.visibility !== "public" ? <Lock className="size-3 shrink-0" aria-label="Private" /> : null}
                          <span className="truncate">{portal.description || `/p/${portal.slug}`}</span>
                        </p>
                      </div>
                      <ToneBadge
                        tone={role === "student" ? "tone-230" : "tone-285"}
                        icon={role === "student" ? GraduationCap : UserCog}
                        solid={role === "owner"}
                      >
                        {role === "admin" ? "Co-teacher" : role === "owner" ? "Owner" : "Student"}
                      </ToneBadge>
                      <ChevronRight className="size-4 shrink-0 text-tone" aria-hidden />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="min-w-0">
          <JoinClass />
        </div>
      </div>
    </>
  );
}
