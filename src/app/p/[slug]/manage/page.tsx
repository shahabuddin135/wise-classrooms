import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPortalBySlug } from "@/lib/data/portals";
import { listAnnouncements, listResources, listMedia } from "@/lib/data/content";
import { listAssignments } from "@/lib/data/assignments";
import { Settings2 } from "lucide-react";
import { TopBar } from "@/components/ui/top-bar";
import { Button } from "@/components/ui/button";
import { OnboardingChecklist } from "@/components/portal/onboarding-checklist";
import { ManageBoard } from "./manage-board";

export const metadata: Metadata = { title: "Manage portal" };

type Props = { params: Promise<{ slug: string }> };

export default async function ManagePage({ params }: Props) {
  const { slug } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) notFound();
  if (!view.isAdmin) redirect(`/p/${slug}`);

  const portalId = view.portal.id;
  const [announcements, assignmentItems, resources, media] = await Promise.all([
    listAnnouncements(portalId),
    listAssignments(portalId),
    listResources(portalId),
    listMedia(portalId),
  ]);

  return (
    <>
      <TopBar
        brandHref={`/p/${slug}`}
        right={
          view.isOwner ? (
            <Button asChild size="sm" variant="outline">
              <Link href={`/p/${slug}/settings`}><Settings2 className="h-4 w-4" /> Settings</Link>
            </Button>
          ) : null
        }
      />
      <main className="mx-auto max-w-3xl px-5 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">Manage {view.portal.name}</h1>
          <p className="text-sm text-muted-foreground">
            Add and publish content. Drafts are only visible to you and other admins.
          </p>
        </div>

        {view.isOwner ? (
          <OnboardingChecklist
            steps={[
              { label: "Choose who can see and join your portal", done: view.portal.visibility !== "private" || view.portal.join_mode !== "code", href: `/p/${slug}/settings` },
              { label: "Post a welcome announcement", done: announcements.length > 0 },
              { label: "Create your first assignment", done: assignmentItems.length > 0 },
              { label: "Add a resource or two", done: resources.length > 0 },
            ]}
          />
        ) : null}

        <ManageBoard
          portalId={portalId}
          slug={slug}
          announcements={announcements}
          assignments={assignmentItems.map((i) => i.assignment)}
          resources={resources}
          media={media}
        />
      </main>
    </>
  );
}
