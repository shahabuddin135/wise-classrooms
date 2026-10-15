import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Info, Inbox, Receipt, Save, Wallet } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, EmptyState } from "@/components/shell/page-header";
import { FeePlanForm } from "@/components/fees/fee-plan-form";
import { FeePlanSheet } from "@/components/fees/fee-plan-sheet";
import { BillButton, FeeBoardList, PendingClaims } from "@/components/fees/fee-board";
import { FeeStateBadge } from "@/components/fees/fee-state-badge";
import { PayDialog } from "@/components/fees/pay-dialog";
import { getFeeBoard, getMyFees } from "@/lib/data/fees";
import { getClassSettings } from "@/lib/data/schedule";
import { getMyProfile } from "@/lib/data/profile";
import { getUser, isGuest } from "@/lib/auth/permissions";
import { formatMoney } from "@/lib/fees/money";
import { currentPeriod, daysUntil, isMonthPeriod, methodLabel, periodLabel, receiptLabel, shiftPeriod, todayIn } from "@/lib/fees/periods";
import { shortDate } from "@/lib/fees/whatsapp";
import { portalHref } from "@/lib/portal-nav";
import { cn } from "@/lib/utils";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Fees" };

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const NEEDS_0031 = (
  <Panel>
    <EmptyState
      icon={<Wallet />}
      tone="tone-brand"
      title="Fees aren't switched on yet"
      description="This needs database migration 0031. Once it is applied, you can set a fee here and students can tell you when they've paid."
    />
  </Panel>
);

/**
 * Fees (P19). Teachers get the month: what needs checking, who owes what, and
 * one tap to bill, confirm, remind or record. Students get their own fees and
 * one button. Classmates never see each other's fees (RLS, migration 0031).
 */
export default async function FeesPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const ctx = await portalContext(slug);
  if (!ctx.activeMember && !ctx.isAdmin) notFound();

  const settings = await getClassSettings(ctx.portal.id);
  const tz = settings.timezone;
  const today = todayIn(tz);
  const thisMonth = currentPeriod(tz);

  if (!ctx.isAdmin) return <StudentFees ctx={ctx} today={today} tz={tz} />;

  const requested = (await searchParams).period;
  const wanted = typeof requested === "string" && (isMonthPeriod(requested) || requested === "once") ? requested : null;
  // A one-time plan has one period; a monthly plan defaults to this month.
  const firstBoard = await getFeeBoard(ctx.portal.id, wanted ?? thisMonth, tz);
  const board =
    firstBoard.plan?.cycle === "once" && firstBoard.period !== "once"
      ? await getFeeBoard(ctx.portal.id, "once", tz)
      : firstBoard.plan?.cycle === "monthly" && firstBoard.period === "once"
        ? await getFeeBoard(ctx.portal.id, thisMonth, tz)
        : firstBoard;

  const [user, me] = await Promise.all([getUser(), getMyProfile()]);
  const guest = isGuest(user);
  const plan = board.plan;
  const label = board.period === "once" ? "the course fee" : periodLabel(board.period);
  const monthly = plan?.cycle === "monthly";
  const canBillAhead = monthly && board.period <= shiftPeriod(thisMonth, 1) && board.period >= (plan?.startsOn.slice(0, 7) ?? "");

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Fees" }])}
        section="fees"
        title="Fees"
        description={plan ? (monthly ? `${formatMoney(plan.amountMinor, plan.currency)} a month` : `${formatMoney(plan.amountMinor, plan.currency)} for the course`) : "Who has paid, what is due, and receipts"}
        actions={plan && !guest ? <FeePlanSheet portalId={ctx.portal.id} plan={plan} thisMonth={thisMonth} today={today} /> : null}
      />

      {!board.available ? (
        NEEDS_0031
      ) : guest ? (
        <Panel title="Save your account to collect fees" tone="tone-warning" icon={Save}>
          <p className="text-[13px] text-muted-foreground">
            Money needs an account you can always sign back into, so fees are for saved accounts. Saving takes a minute
            and keeps your classroom exactly as it is.
          </p>
          <Button asChild className="mt-3">
            <Link href="/settings/account">Save your account</Link>
          </Button>
        </Panel>
      ) : !plan ? (
        <Panel title="Set your fee" tone="tone-brand" icon={Wallet} description="Once it's set, bill a month in one tap and see who has paid.">
          <div className="max-w-lg">
            <FeePlanForm portalId={ctx.portal.id} plan={null} thisMonth={thisMonth} today={today} />
          </div>
        </Panel>
      ) : (
        <div className="space-y-4">
          {!plan.isActive ? (
            <p className="flex items-center gap-2 rounded-md border bg-muted/50 px-3 py-2 text-[13px] text-muted-foreground">
              <Info className="size-4 shrink-0" aria-hidden /> Fees are paused. Nothing new can be billed until you turn them back on in fee settings.
            </p>
          ) : null}

          {board.pending.length ? (
            <Panel
              title={`${board.pending.length} payment${board.pending.length === 1 ? "" : "s"} to check`}
              tone="tone-warning"
              icon={Inbox}
              description="Students say they've paid. Confirm what arrived; a receipt is made for each."
              bodyClassName="p-0"
            >
              <PendingClaims portalId={ctx.portal.id} claims={board.pending} />
            </Panel>
          ) : null}

          <Panel
            title={monthly ? periodLabel(board.period) : "Course fee"}
            tone="tone-brand"
            icon={Receipt}
            actions={
              monthly ? (
                <div className="flex items-center gap-1">
                  <Button asChild variant="ghost" size="icon-sm" aria-label="Previous month">
                    <Link href={`${portalHref(slug, "fees")}?period=${shiftPeriod(board.period, -1)}`}>
                      <ChevronLeft aria-hidden />
                    </Link>
                  </Button>
                  {board.period !== thisMonth ? (
                    <Button asChild variant="ghost" size="xs">
                      <Link href={portalHref(slug, "fees")}>This month</Link>
                    </Button>
                  ) : null}
                  <Button asChild variant="ghost" size="icon-sm" aria-label="Next month">
                    <Link href={`${portalHref(slug, "fees")}?period=${shiftPeriod(board.period, 1)}`}>
                      <ChevronRight aria-hidden />
                    </Link>
                  </Button>
                </div>
              ) : null
            }
            bodyClassName="p-0"
          >
            <dl className="grid grid-cols-2 gap-px border-b bg-border sm:grid-cols-4">
              {[
                { label: "Collected", value: formatMoney(board.totals.collectedMinor, plan.currency), tone: "text-success" },
                { label: "Still owed", value: formatMoney(board.totals.outstandingMinor, plan.currency), tone: board.totals.outstandingMinor ? "text-foreground" : "text-muted-foreground" },
                { label: "Overdue", value: `${board.totals.overdue} student${board.totals.overdue === 1 ? "" : "s"}`, tone: board.totals.overdue ? "text-danger" : "text-muted-foreground" },
                { label: "Not billed", value: `${board.totals.unbilled} student${board.totals.unbilled === 1 ? "" : "s"}`, tone: "text-muted-foreground" },
              ].map((s) => (
                <div key={s.label} className="bg-card px-4 py-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{s.label}</dt>
                  <dd className={cn("tabular mt-0.5 text-lg font-bold", s.tone)}>{s.value}</dd>
                </div>
              ))}
            </dl>

            {board.totals.unbilled > 0 && plan.isActive && (!monthly || canBillAhead) ? (
              <div className="flex flex-col gap-2 border-b bg-primary-soft/40 px-4 py-3 sm:flex-row sm:items-center">
                <p className="flex-1 text-[13px]">
                  {board.totals.unbilled === board.rows.length
                    ? `Nobody has a fee for ${label} yet. Billing makes one for every student and lets them know.`
                    : `${board.totals.unbilled} student${board.totals.unbilled === 1 ? " has" : "s have"} no fee for ${label} yet (joined later, probably).`}
                </p>
                <BillButton portalId={ctx.portal.id} period={board.period} label={monthly ? periodLabel(board.period).split(" ")[0]! : "the course fee"} count={board.totals.unbilled} />
              </div>
            ) : null}

            {board.rows.length === 0 ? (
              <EmptyState
                icon={<Wallet />}
                tone="tone-brand"
                title="No students yet"
                description="When students join, they appear here, ready to bill."
              />
            ) : (
              <FeeBoardList
                ctx={{
                  portalId: ctx.portal.id,
                  slug,
                  classroom: ctx.portal.name,
                  teacherName: me?.displayName ?? null,
                  instructions: plan.instructions,
                  currency: plan.currency,
                  today,
                }}
                rows={board.rows}
              />
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}

/** A student's own fees: the one that matters now, how to pay, and the history. */
async function StudentFees({ ctx, today, tz }: { ctx: Awaited<ReturnType<typeof portalContext>>; today: string; tz: string | null }) {
  const user = await getUser();
  if (!user) notFound();
  const { available, plan, dues } = await getMyFees(ctx.portal.id, user.id, tz);
  const current = dues.find((d) => d.state === "overdue" || d.state === "due" || d.state === "part" || d.state === "waiting") ?? null;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader crumbs={ctx.crumbs([{ label: "Fees" }])} section="fees" title="Your fees" description="Only you and your teachers can see this page." />
      {!available ? (
        NEEDS_0031
      ) : dues.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<Wallet />}
            tone="tone-brand"
            title="Nothing to pay"
            description={plan ? "Your teacher hasn't billed you for anything yet." : "This classroom doesn't use fees."}
          />
        </Panel>
      ) : (
        <div className="space-y-4">
          {current ? (
            <Panel title={current.label} tone={current.state === "overdue" ? "tone-danger" : "tone-brand"} icon={Wallet}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="tabular text-2xl font-bold">{formatMoney(Math.max(0, current.amountMinor - current.confirmedMinor), current.currency)}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
                    <FeeStateBadge state={current.state} />
                    {current.state === "waiting"
                      ? "Your teacher is checking your payment."
                      : (() => {
                          const days = daysUntil(current.dueOn, today);
                          return days < 0 ? `Was due on ${shortDate(current.dueOn)}` : days === 0 ? "Due today" : `Due on ${shortDate(current.dueOn)}`;
                        })()}
                  </p>
                </div>
                {current.state !== "waiting" ? (
                  <PayDialog
                    portalId={ctx.portal.id}
                    today={today}
                    due={{ id: current.id, label: current.label, amountMinor: current.amountMinor, confirmedMinor: current.confirmedMinor, currency: current.currency }}
                  >
                    <Button size="lg">I&apos;ve paid</Button>
                  </PayDialog>
                ) : null}
              </div>
            </Panel>
          ) : null}

          {plan?.instructions ? (
            <Panel title="How to pay" tone="tone-neutral" icon={Info}>
              <p className="whitespace-pre-line text-[14px]">{plan.instructions}</p>
              <p className="mt-2 text-[12px] text-muted-foreground">After paying, tap &ldquo;I&apos;ve paid&rdquo; and attach the screenshot.</p>
            </Panel>
          ) : null}

          <Panel title="All your fees" tone="tone-brand" icon={Receipt} bodyClassName="p-0">
            <ul className="divide-y">
              {dues.map((d) => (
                <li key={d.id} className="px-4 py-3">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{d.label}</span>
                    <span className="tabular text-[13px] text-muted-foreground">{formatMoney(d.amountMinor, d.currency)}</span>
                    <FeeStateBadge state={d.state} />
                  </p>
                  {d.payments.length ? (
                    <ul className="mt-1 space-y-0.5 text-[12px] text-muted-foreground">
                      {d.payments.map((p) => (
                        <li key={p.id}>
                          {formatMoney(p.amountMinor, d.currency)} by {methodLabel(p.method)} on {shortDate(p.paidOn)}:{" "}
                          {p.status === "confirmed" ? (
                            <Link href={`${portalHref(ctx.slug, "fees")}/receipts/${p.id}`} className="font-medium text-primary hover:underline">
                              receipt {receiptLabel(p.receiptNo)}
                            </Link>
                          ) : p.status === "pending" ? (
                            "waiting for your teacher"
                          ) : p.status === "rejected" ? (
                            <span className="text-danger">not confirmed{p.note ? `: ${p.note}` : ""}</span>
                          ) : (
                            `voided${p.note ? `: ${p.note}` : ""}`
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </div>
  );
}
