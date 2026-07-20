import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPortalBySlug } from "@/lib/data/portals";
import { getAssignmentDetail, getSubmissionsForReview } from "@/lib/data/assignments";
import { TopBar } from "@/components/ui/top-bar";
import { ReviewClient } from "./review-client";

export const metadata: Metadata = { title: "Review submissions" };

type Props = { params: Promise<{ slug: string; assignmentId: string }> };

export default async function ReviewPage({ params }: Props) {
  const { slug, assignmentId } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) notFound();
  if (!view.isAdmin) redirect(`/p/${slug}/a/${assignmentId}`);

  const [detail, items] = await Promise.all([
    getAssignmentDetail(view.portal.id, assignmentId),
    getSubmissionsForReview(view.portal.id, assignmentId),
  ]);
  if (!detail) notFound();

  return (
    <>
      <TopBar brandHref={`/p/${slug}`} />
      <main className="mx-auto max-w-2xl px-5 py-8">
        <Link href={`/p/${slug}/a/${assignmentId}`} className="text-sm text-muted-foreground hover:underline">
          ← {detail.assignment.title}
        </Link>
        <h1 className="mb-1 mt-2 text-2xl font-bold tracking-tight">Review submissions</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Approving awards {detail.assignment.xp_reward} XP (once) and may unlock badges.
        </p>
        <ReviewClient portalId={view.portal.id} items={items} />
      </main>
    </>
  );
}
