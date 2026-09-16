import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPortalMembers } from "@/lib/data/portals";
import { getAuditLog } from "@/lib/data/audit";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader } from "@/components/shell/page-header";
import { SettingsClient } from "./settings-client";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Class settings" };

type Props = { params: Promise<{ slug: string }> };

export default async function PortalSettingsPage({ params }: Props) {
  const { slug } = await params;
  const ctx = await portalContext(slug);
  if (!ctx.isAdmin) redirect(portalHref(slug));

  const [members, audit] = await Promise.all([
    getPortalMembers(ctx.portal.id),
    ctx.isOwner ? getAuditLog(ctx.portal.id, 30) : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Settings" }])}
        section="settings"
        title="Settings"
        description="How the class looks, who can see and join it, and its rewards."
      />
      <SettingsClient
        portal={ctx.portal}
        members={members}
        isOwner={ctx.isOwner}
        audit={audit.map((a) => ({ action: a.action, actor: a.actor_display, created_at: a.created_at }))}
      />
    </div>
  );
}
