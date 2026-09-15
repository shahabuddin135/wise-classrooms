import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  Building2,
  Users,
  Trash2,
  GraduationCap,
  ClipboardList,
  Send,
  CheckCircle2,
  Hand,
  UserPlus,
  TrendingUp,
} from "@/components/icons";
import { getSuperAdmin } from "@/lib/auth/superadmin";
import { getDeveloperStats, getLiveActiveCounts, getAllPortalsForDev } from "@/lib/data/developer";
import { TopBar } from "@/components/ui/top-bar";
import { LiveCounts } from "./live-counts";
import { PortalsExplorer } from "./portals-explorer";

export const metadata: Metadata = {
  title: "Developer",
  robots: { index: false, follow: false },
};

export default async function DeveloperPage() {
  // 404 (not 403) for anyone who isn't a verified superadmin — don't reveal the
  // route exists.
  const dev = await getSuperAdmin();
  if (!dev) notFound();

  const [stats, live, portals] = await Promise.all([
    getDeveloperStats(),
    getLiveActiveCounts(),
    getAllPortalsForDev(),
  ]);

  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <header className="mb-6">
          <p className="text-sm font-medium text-primary">Developer console</p>
          <h1 className="text-3xl font-bold tracking-tight">Platform stats</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as {dev.email}. Visible only to developer accounts.
          </p>
        </header>

        <div className="mb-8">
          <LiveCounts initial={live} />
        </div>

        <StatGroup title="Classes & people">
          <Stat Icon={Building2} label="Active classes" value={stats.activePortals} />
          <Stat Icon={Users} label="Total users" value={stats.totalUsers} />
          <Stat Icon={GraduationCap} label="Teacher seats" value={stats.teacherSeats} />
          <Stat Icon={Users} label="Student seats" value={stats.studentSeats} />
          <Stat Icon={Trash2} label="Deleted classes" value={stats.deletedPortals} muted />
        </StatGroup>

        <StatGroup title="Work & engagement">
          <Stat Icon={ClipboardList} label="Assignments" value={stats.totalAssignments} />
          <Stat Icon={CheckCircle2} label="Published" value={stats.publishedAssignments} />
          <Stat Icon={Send} label="Submissions" value={stats.totalSubmissions} />
          <Stat Icon={CheckCircle2} label="Approved" value={stats.approvedSubmissions} />
          <Stat Icon={Hand} label="Teacher pokes" value={stats.totalPokes} />
        </StatGroup>

        <StatGroup title="Growth">
          <Stat Icon={UserPlus} label="Signups · 24h" value={stats.signups24h} />
          <Stat Icon={TrendingUp} label="Signups · 7d" value={stats.signups7d} />
        </StatGroup>

        <PortalsExplorer portals={portals} />
      </main>
    </>
  );
}

function StatGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{children}</div>
    </section>
  );
}

function Stat({
  Icon,
  label,
  value,
  muted = false,
}: {
  Icon: typeof Building2;
  label: string;
  value: number;
  muted?: boolean;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-elev1">
      <span
        className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl ${
          muted ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary"
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <p className="text-2xl font-bold tabular-nums">{value.toLocaleString()}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
