import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAssignmentDetail, getSubmissionsForReview } from "@/lib/data/assignments";
import { portalHref } from "@/lib/portal-nav";
import { Eye, Inbox } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shell/page-header";
import { ReviewClient } from "./review-client";
import { portalContext } from "../../../portal-context";
import { SECTION_TONE } from "@/lib/ui/tones";

export const metadata: Metadata = { title: "Review submissions" };

type Props = { params: Promise<{ slug: string; assignmentId: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ReviewPage({ params }: Props) {
  const { slug, assignmentId } = await params;
  if (!UUID.test(assignmentId)) notFound();
  const ctx = await portalContext(slug);
  if (!ctx.isAdmin) redirect(`/p/${slug}/a/${assignmentId}`);

  const [detail, items] = await Promise.all([
    getAssignmentDetail(ctx.portal.id, assignmentId),
    getSubmissionsForReview(ctx.portal.id, assignmentId),
  ]);
  if (!detail) notFound();
  const { assignment } = detail;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        crumbs={ctx.crumbs([
          { label: "Assignments", href: portalHref(slug, "assignments") },
          { label: assignment.title, href: `/p/${slug}/a/${assignmentId}` },
          { label: "Review" },
        ])}
        title="Review submissions"
        icon={Inbox}
        tone={SECTION_TONE.assignments}
        description={
          assignment.xp_reward > 0
            ? `${assignment.title} · approving awards ${assignment.xp_reward} XP once, and may unlock badges.`
            : assignment.title
        }
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/p/${slug}/a/${assignmentId}`}>
              <Eye aria-hidden /> View assignment
            </Link>
          </Button>
        }
      />
      <ReviewClient portalId={ctx.portal.id} items={items} />
    </div>
  );
}
