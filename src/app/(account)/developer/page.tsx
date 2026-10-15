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
import { PageHeader } from "@/components/shell/page-header";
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
      <PageHeader
        crumbs={[{ label: "Platform" }, { label: "Developer console" }]}
        title="Platform stats"
        description="Visible only to developer accounts."
      />
      <div>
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
      </div>
    </>
  );
}

function StatGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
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
    <div className="rounded-lg border bg-card p-3">
      <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <Icon className={muted ? "size-3.5" : "size-3.5 text-primary"} aria-hidden />
        {label}
      </p>
      <p className="tabular mt-1.5 text-xl font-semibold">{value.toLocaleString("en-GB")}</p>
    </div>
  );
}
