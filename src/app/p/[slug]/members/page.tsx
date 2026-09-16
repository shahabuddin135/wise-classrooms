import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPortalMembers } from "@/lib/data/portals";
import { listInvites } from "@/lib/data/invites";
import { getPortalStudents } from "@/lib/data/students";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader } from "@/components/shell/page-header";
import { MembersPanel } from "./members-panel";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Members" };

type Props = { params: Promise<{ slug: string }> };

export default async function MembersPage({ params }: Props) {
  const { slug } = await params;
  const ctx = await portalContext(slug);
  if (!ctx.isAdmin) redirect(portalHref(slug));

  const [members, invites, roster] = await Promise.all([
    getPortalMembers(ctx.portal.id),
    listInvites(ctx.portal.id, { isOwner: ctx.isOwner }),
    getPortalStudents(ctx.portal.id),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Members" }])}
        section="members"
        title="Members"
        description="Students and teachers in this class, and how new people get in."
      />
      <MembersPanel
        portalId={ctx.portal.id}
        slug={slug}
        isOwner={ctx.isOwner}
        members={members}
        invites={invites}
        activeIds={roster.students.filter((s) => s.isActive).map((s) => s.userId)}
      />
    </div>
  );
}
