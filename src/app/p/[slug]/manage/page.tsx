import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getPortalBySlug, getPortalMembers } from "@/lib/data/portals";
import { listAnnouncements, listResources, listMedia } from "@/lib/data/content";
import { listAssignments } from "@/lib/data/assignments";
import { getAuditLog } from "@/lib/data/audit";
import { listInvites } from "@/lib/data/invites";
import { getSchedule, toSessionViews } from "@/lib/data/schedule";
import { TopBar } from "@/components/ui/top-bar";
import { PortalAdminHub } from "./portal-admin-hub";

export const metadata: Metadata = { title: "Manage class" };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ManagePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) notFound();
  if (!view.isAdmin) redirect(`/p/${slug}`);

  const portalId = view.portal.id;
  const tabParam = (await searchParams).tab;
  const rawTab = Array.isArray(tabParam) ? tabParam[0] : tabParam;
  const initialTab =
    rawTab === "classes"
      ? "classes"
      : rawTab === "members"
        ? "members"
        : rawTab === "settings" && view.isOwner
          ? "settings"
          : "content";

  const [announcements, assignmentItems, resources, media, members, invites, audit, schedule] =
    await Promise.all([
      listAnnouncements(portalId),
      listAssignments(portalId),
      listResources(portalId),
      listMedia(portalId),
      getPortalMembers(portalId),
      listInvites(portalId),
      view.isOwner ? getAuditLog(portalId, 30) : Promise.resolve([]),
      getSchedule(portalId),
    ]);

  const auditRows = audit.map((a) => ({
    action: a.action,
    actor: a.actor_display,
    created_at: a.created_at,
  }));

  return (
    <>
      <TopBar brandHref="/me" />
      <PortalAdminHub
        slug={slug}
        portal={view.portal}
        isOwner={view.isOwner}
        initialTab={initialTab}
        announcements={announcements}
        assignments={assignmentItems.map((i) => i.assignment)}
        resources={resources}
        media={media}
        members={members}
        invites={invites}
        audit={auditRows}
        sessions={toSessionViews(schedule.sessions, schedule.settings)}
        classSettings={schedule.settings}
        autoTourKey="wp-onboarded-hub"
      />
    </>
  );
}
