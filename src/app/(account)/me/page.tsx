import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpen,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  Inbox,
  ListChecks,
  Lock,
  PencilLine,
  Plus,
  Radio,
  Save,
  UserCog,
  Wallet,
  Idea,
  type AppIcon,
} from "@/components/icons";
import { getUser, isGuest } from "@/lib/auth/permissions";
import { listMyPortals } from "@/lib/data/portals";
import { getHome } from "@/lib/data/home";
import type { PickUpKind } from "@/lib/data/pick-up";
import { publicAssetUrl } from "@/lib/storage-url";
import { portalHref } from "@/lib/portal-nav";
import { Button } from "@/components/ui/button";
import { ToneBadge } from "@/components/ui/tone";
import { PageHeader, Panel, EmptyState } from "@/components/shell/page-header";
import { PortalMark } from "@/components/shell/portal-sidebar";
import { TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import { JoinClass } from "./join-class";

export const metadata: Metadata = { title: "Your classrooms" };

const ROLE_ORDER = { owner: 0, admin: 1, student: 2 } as const;

const KIND_ICON: Record<PickUpKind, AppIcon> = {
  live: Radio,
  class: CalendarClock,
  work: ClipboardList,
  fix: PencilLine,
  lesson: BookOpen,
  quiz: ListChecks,
  review: Inbox,
  fee: Wallet,
  tip: Idea,
};

/**
 * The account home (P21): what to do next across every classroom, then the
 * classrooms themselves. It is where the installed app opens, so it answers
 * "what now?" before it lists anything.
 */
export default async function ClassroomsPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/me");

  const mine = (await listMyPortals()).sort(
    (a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.portal.name.localeCompare(b.portal.name)
  );
  const home = mine.length ? await getHome(mine, user.id) : { items: [], next: new Map() };
  const guest = isGuest(user);

  return (
    <>
      <PageHeader
        crumbs={[]}
        icon={GraduationCap}
        tone="tone-brand"
        title="Your classrooms"
        description={mine.length ? "What's next, then every class you teach or take." : "Join your class, or start your own."}
        actions={
          <Button asChild size="sm">
            <Link href="/classrooms/new">
              <Plus aria-hidden /> New classroom
            </Link>
          </Button>
        }
      />

      {guest ? (
        <p className="tone-warning mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-tone-line bg-tone-soft/50 px-3 py-2 text-[13px]">
          <Save className="size-4 shrink-0 text-tone" aria-hidden />
          <span className="min-w-0 flex-1">You&apos;re using a guest account. It lives in this browser until you save it.</span>
          <Link href="/settings/account" className="font-semibold text-tone hover:underline">
            Save your account
          </Link>
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          {home.items.length ? (
            <Panel title="Up next" tone="tone-brand" icon={CalendarClock} bodyClassName="p-0">
              <ul className="divide-y">
                {home.items.map((item) => {
                  const Icon = KIND_ICON[item.kind];
                  return (
                    <li key={item.id} className={cn(item.urgent ? TONE.brand : TONE.neutral, "relative transition-colors hover:bg-muted/50")}>
                      {item.urgent ? <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-tone-fill" /> : null}
                      <div className="flex items-center gap-3 px-4 py-3">
                        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-md bg-tone-soft text-tone">
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-tone">{item.eyebrow}</p>
                          <Link href={item.href} className="line-clamp-1 font-medium outline-none after:absolute after:inset-0 focus-visible:underline">
                            {item.title}
                          </Link>
                          <p className="truncate text-[12px] text-muted-foreground">{item.classroom}</p>
                        </div>
                        <span className="hidden shrink-0 text-[13px] font-medium text-tone sm:inline">{item.cta}</span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}

          <Panel title={`${mine.length} classroom${mine.length === 1 ? "" : "s"}`} tone="tone-brand" icon={GraduationCap} bodyClassName={mine.length ? "p-3" : "p-0"}>
            {mine.length === 0 ? (
              <EmptyState
                icon={<GraduationCap />}
                tone="tone-brand"
                title="No classrooms yet"
                description="Open the link your teacher shared to join a class, or start your own in a minute."
                action={
                  <Button asChild>
                    <Link href="/classrooms/new">
                      <Plus aria-hidden /> Create a classroom
                    </Link>
                  </Button>
                }
              />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {mine.map(({ portal, role }) => {
                  const next = home.next.get(portal.id) ?? null;
                  return (
                    <li key={portal.id} className="tone-brand relative flex flex-col gap-3 rounded-lg border bg-card p-4 transition-colors hover:border-tone-line hover:bg-tone-soft/30">
                      <div className="flex items-start gap-3">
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
                            className="line-clamp-2 font-semibold outline-none after:absolute after:inset-0 hover:text-tone focus-visible:underline"
                          >
                            {portal.name}
                          </Link>
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-muted-foreground">
                            {portal.visibility !== "public" ? <Lock className="size-3 shrink-0" aria-label="Private" /> : null}
                            <span className="truncate">{portal.description || `/p/${portal.slug}`}</span>
                          </p>
                        </div>
                      </div>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                        <ToneBadge
                          tone={role === "student" ? "tone-neutral" : "tone-brand"}
                          icon={role === "student" ? GraduationCap : UserCog}
                          solid={role === "owner"}
                        >
                          {role === "admin" ? "Co-teacher" : role === "owner" ? "Owner" : "Student"}
                        </ToneBadge>
                        {next ? (
                          <span className={cn("inline-flex items-center gap-1.5 text-[12px] font-medium", next.live ? "text-danger" : "text-muted-foreground")}>
                            {next.live ? <Radio className="size-3.5" aria-hidden /> : <CalendarClock className="size-3.5" aria-hidden />}
                            {next.label}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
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
