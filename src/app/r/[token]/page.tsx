import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2, Circle, ClipboardList, NotePen, UserCheck, Wallet, XCircle } from "@/components/icons";
import { Brand } from "@/components/ui/brand";
import { createClient } from "@/lib/supabase/server";
import { hashToken, isWellFormedToken } from "@/lib/week/family-link";
import { rateLimitByIp } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";
import { formatMoney } from "@/lib/fees/money";
import { shortDate } from "@/lib/fees/whatsapp";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Progress",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

type Report = {
  student: string;
  classroom: string;
  generated_at: string;
  attendance: { title: string; starts_at: string; status: string }[];
  work: { title: string; due_at: string; status: string }[];
  quizzes_passed: number;
  has_fees: boolean;
  fees_open: { label: string; amount_minor: number; currency: string; due_on: string; paid_minor: number }[];
  notes: { week_start: string; body: string }[];
};

const MARK: Record<string, { label: string; icon: typeof CheckCircle2; className: string }> = {
  present: { label: "Came", icon: CheckCircle2, className: "text-success" },
  late: { label: "Came late", icon: CheckCircle2, className: "text-warning" },
  absent: { label: "Missed", icon: XCircle, className: "text-danger" },
  excused: { label: "Excused", icon: Circle, className: "text-muted-foreground" },
  unmarked: { label: "Not marked", icon: Circle, className: "text-muted-foreground" },
};

const HANDED_IN = new Set(["submitted", "under_review", "needs_changes", "approved", "rejected"]);
const WORK_LABEL: Record<string, string> = {
  submitted: "Handed in",
  under_review: "Handed in",
  approved: "Handed in, approved",
  needs_changes: "Handed in, needs changes",
  rejected: "Handed in, not accepted",
  missing: "Not handed in",
  draft: "Not handed in",
};

const isoDay = (iso: string) => iso.slice(0, 10);

/**
 * The family link (P20): what a parent sees, without an account.
 *
 * Everything comes from family_report(), one database function that returns
 * one student's record for a live link and nothing otherwise, so this page
 * holds no service key. Not indexed, not cached, rate-limited per network.
 */
export default async function FamilyReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isWellFormedToken(token)) notFound();
  try {
    await rateLimitByIp("family_report", 60, 3600);
  } catch (e) {
    if (e instanceof AppError && e.code === "RATE_LIMITED") {
      return (
        <Shell>
          <p className="text-[14px] text-muted-foreground">This link has been opened many times from this network. Try again in a little while.</p>
        </Shell>
      );
    }
    throw e;
  }

  const supabase = await createClient();
  const { data } = await supabase.rpc("family_report", { p_token_hash: hashToken(token) });
  const report = data as unknown as Report | null;
  if (!report) notFound();

  const held = report.attendance.filter((a) => a.status !== "excused" && a.status !== "unmarked");
  const came = held.filter((a) => a.status === "present" || a.status === "late").length;
  const handedIn = report.work.filter((w) => HANDED_IN.has(w.status)).length;

  return (
    <Shell>
      <header className="space-y-1">
        <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">{report.classroom}</p>
        <h1 className="text-2xl font-bold tracking-tight">{report.student}&apos;s progress</h1>
        <p className="text-[13px] text-muted-foreground">Up to {shortDate(isoDay(report.generated_at))}. Only people with this link can see it.</p>
      </header>

      <dl className="grid grid-cols-3 gap-2">
        {[
          { label: "Classes", value: held.length ? `${came} of ${held.length}` : "None yet" },
          { label: "Work handed in", value: report.work.length ? `${handedIn} of ${report.work.length}` : "None due" },
          { label: "Quizzes passed", value: String(report.quizzes_passed) },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border bg-card px-3 py-2.5">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{s.label}</dt>
            <dd className="tabular mt-0.5 text-lg font-bold">{s.value}</dd>
          </div>
        ))}
      </dl>

      {report.notes.length ? (
        <Section title="Notes from the teacher" icon={NotePen}>
          <ul className="space-y-3">
            {report.notes.map((n) => (
              <li key={n.week_start} className="rounded-md border bg-muted/30 p-3">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Week of {shortDate(n.week_start)}</p>
                <p className="whitespace-pre-line text-[14px]">{n.body}</p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title="Recent classes" icon={UserCheck}>
        {report.attendance.length ? (
          <ul className="divide-y rounded-md border">
            {report.attendance.map((a) => {
              const m = MARK[a.status] ?? MARK.unmarked!;
              return (
                <li key={`${a.starts_at}-${a.title}`} className="flex items-center gap-3 px-3 py-2 text-[14px]">
                  <m.icon className={cn("size-4 shrink-0", m.className)} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{a.title}</span>
                  <span className="text-[12px] text-muted-foreground">{shortDate(isoDay(a.starts_at))}</span>
                  <span className={cn("w-24 text-right text-[12px] font-medium", m.className)}>{m.label}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-[13px] text-muted-foreground">No classes yet.</p>
        )}
      </Section>

      <Section title="Work" icon={ClipboardList}>
        {report.work.length ? (
          <ul className="divide-y rounded-md border">
            {report.work.map((w) => {
              const done = HANDED_IN.has(w.status);
              return (
                <li key={`${w.due_at}-${w.title}`} className="flex items-center gap-3 px-3 py-2 text-[14px]">
                  {done ? <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden /> : <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />}
                  <span className="min-w-0 flex-1 truncate">{w.title}</span>
                  <span className="text-[12px] text-muted-foreground">due {shortDate(isoDay(w.due_at))}</span>
                  <span className={cn("w-36 text-right text-[12px] font-medium", done ? "text-success" : "text-warning")}>{WORK_LABEL[w.status] ?? w.status}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-[13px] text-muted-foreground">No work due in the last few weeks.</p>
        )}
      </Section>

      {report.has_fees ? (
        <Section title="Fees" icon={Wallet}>
          {report.fees_open.length ? (
            <ul className="divide-y rounded-md border">
              {report.fees_open.map((f) => (
                <li key={f.label} className="flex items-center gap-3 px-3 py-2 text-[14px]">
                  <span className="min-w-0 flex-1">{f.label}</span>
                  <span className="text-[12px] text-muted-foreground">due {shortDate(f.due_on)}</span>
                  <span className="tabular w-28 text-right font-medium">{formatMoney(Math.max(0, f.amount_minor - f.paid_minor), f.currency)} left</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 text-[14px] text-success">
              <CheckCircle2 className="size-4" aria-hidden /> All fees paid.
            </p>
          )}
        </Section>
      ) : null}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <Brand />
      {children}
    </main>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: typeof CheckCircle2; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold">
        <Icon className="size-4 text-primary" aria-hidden /> {title}
      </h2>
      {children}
    </section>
  );
}
