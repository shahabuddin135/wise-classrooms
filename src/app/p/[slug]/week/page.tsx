import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NotePen, Save, Users } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, EmptyState } from "@/components/shell/page-header";
import { RoundStudent, type RoundCard } from "@/components/week/week-round";
import { getWeekRound, type WeekStudent } from "@/lib/data/week";
import { getClassSettings } from "@/lib/data/schedule";
import { getMyProfile } from "@/lib/data/profile";
import { getUser, isGuest } from "@/lib/auth/permissions";
import { draftNote } from "@/lib/week/note";
import { formatMoney } from "@/lib/fees/money";
import { DUE_STATE_LABEL } from "@/lib/fees/periods";
import { shortDate } from "@/lib/fees/whatsapp";
import { formatInZone } from "@/lib/datetime";
import { portalHref } from "@/lib/portal-nav";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "This week" };

type Props = { params: Promise<{ slug: string }> };

function numbers(s: WeekStudent): string {
  const parts: string[] = [];
  parts.push(s.classes.held ? `Classes ${s.classes.attended} of ${s.classes.held}` : "No register taken this week");
  if (s.work.due) parts.push(`Work ${s.work.handedIn} of ${s.work.due}`);
  if (s.quizzes.passed) parts.push(`${s.quizzes.passed} quiz${s.quizzes.passed === 1 ? "" : "zes"} passed`);
  parts.push(s.lastSeenDays === null ? "Never opened" : s.lastSeenDays === 0 ? "Seen today" : `Seen ${s.lastSeenDays} day${s.lastSeenDays === 1 ? "" : "s"} ago`);
  if (s.fee.state !== "none" && s.fee.state !== "unbilled") parts.push(`Fee: ${DUE_STATE_LABEL[s.fee.state].toLowerCase()}`);
  return parts.join(" · ");
}

/**
 * The weekly round (P20, MEMORY D45): two minutes on a Monday. Every student,
 * the ones who need the teacher first, each with a note for their family that
 * the classroom drafted from what it recorded.
 */
export default async function WeekPage({ params }: Props) {
  const { slug } = await params;
  const ctx = await portalContext(slug);
  if (!ctx.isAdmin) redirect(portalHref(slug));

  const [user, me, settings] = await Promise.all([getUser(), getMyProfile(), getClassSettings(ctx.portal.id)]);
  const tz = settings.timezone;

  const header = (description: string) => (
    <PageHeader crumbs={ctx.crumbs([{ label: "This week" }])} section="week" title="This week" description={description} />
  );

  if (isGuest(user)) {
    return (
      <div className="mx-auto max-w-3xl">
        {header("A note home for every family, every week")}
        <Panel title="Save your account to send notes home" tone="tone-warning" icon={Save}>
          <p className="text-[13px] text-muted-foreground">
            Notes go to parents, so they need an account you can always sign back into. Saving takes a minute and keeps
            your classroom exactly as it is.
          </p>
          <Button asChild className="mt-3">
            <Link href="/settings/account">Save your account</Link>
          </Button>
        </Panel>
      </div>
    );
  }

  const round = await getWeekRound(ctx.portal.id, tz);
  const description = `${shortDate(round.window.from)} to ${shortDate(round.window.to)}. Who needs you, and a note for every family.`;

  if (!round.available) {
    return (
      <div className="mx-auto max-w-3xl">
        {header(description)}
        <Panel>
          <EmptyState
            icon={<NotePen />}
            tone="tone-brand"
            title="The weekly round isn't switched on yet"
            description="This needs database migration 0032. Once it is applied, every family can get a note from you each week."
          />
        </Panel>
      </div>
    );
  }

  // "Sat 19 Sept, 8:00 pm" in the classroom's time: a family should never have to guess the day.
  const nextClass = round.nextClass ? formatInZone(round.nextClass.startsAt, tz, "datetime") : null;
  const cards: RoundCard[] = round.students.map((s) => ({
    userId: s.userId,
    name: s.name,
    isGuest: s.isGuest,
    triage: s.triage,
    numbers: numbers(s),
    draft: draftNote({
      signals: s,
      classroom: ctx.portal.name,
      teacherName: me?.displayName ?? null,
      from: round.window.from,
      to: round.window.to,
      nextClass,
      familyUrl: s.link?.url ?? null,
      money: formatMoney,
    }),
    saved: s.saved,
    link: s.link,
    signals: {
      classes: s.classes,
      work: { due: s.work.due, handedIn: s.work.handedIn },
      quizzesPassed: s.quizzes.passed,
      lastSeenDays: s.lastSeenDays,
      fee: s.fee.state,
    },
  }));

  const { families, heardFrom14, sentThisWeek } = round.measure;
  const pct = families ? Math.round((heardFrom14 / families) * 100) : 0;
  const groups: { title: string; level: RoundCard["triage"]["level"] }[] = [
    { title: "Needs you", level: "needs-you" },
    { title: "Keep an eye", level: "watch" },
    { title: "Doing well", level: "fine" },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      {header(description)}

      {cards.length === 0 ? (
        <Panel>
          <EmptyState icon={<Users />} tone="tone-brand" title="No students yet" description="When students join, each one gets a place here." />
        </Panel>
      ) : (
        <div className="space-y-4">
          <Panel tone="tone-brand" icon={NotePen} title="Families who heard from you">
            <div className="space-y-2">
              <p className="flex items-baseline justify-between gap-3">
                <span className="tabular text-2xl font-bold">
                  {heardFrom14} <span className="text-base font-medium text-muted-foreground">of {families}</span>
                </span>
                <span className="text-[13px] text-muted-foreground">
                  in the last 14 days · {sentThisWeek} sent this week
                </span>
              </p>
              <div
                className="h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label="Families who heard from you in the last 14 days"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-[12px] text-muted-foreground">
                A short weekly note home is one of the few things shown in trials to lift attendance and cut failed
                courses. Tap a note to change it; Send opens your WhatsApp with it filled in.
              </p>
            </div>
          </Panel>

          {groups.map(({ title, level }) => {
            const inGroup = cards.filter((c) => c.triage.level === level);
            if (!inGroup.length) return null;
            return (
              <Panel key={level} title={`${title} (${inGroup.length})`} tone={level === "needs-you" ? "tone-danger" : level === "watch" ? "tone-warning" : "tone-success"} bodyClassName="p-0">
                <ul className="divide-y">
                  {inGroup.map((card) => (
                    <RoundStudent key={card.userId} portalId={ctx.portal.id} weekStart={round.window.weekStart} card={card} />
                  ))}
                </ul>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
