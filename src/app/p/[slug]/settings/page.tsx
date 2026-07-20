import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPortalBySlug, getPortalMembers } from "@/lib/data/portals";
import { getAuditLog } from "@/lib/data/audit";
import { Pencil } from "lucide-react";
import { TopBar } from "@/components/ui/top-bar";
import { Button } from "@/components/ui/button";
import { SettingsClient } from "./settings-client";

export const metadata: Metadata = { title: "Portal settings" };

type Props = { params: Promise<{ slug: string }> };

export default async function SettingsPage({ params }: Props) {
  const { slug } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) notFound();
  if (!view.isOwner) redirect(`/p/${slug}`);

  const [members, audit] = await Promise.all([
    getPortalMembers(view.portal.id),
    getAuditLog(view.portal.id, 30),
  ]);
  const auditRows = audit.map((a) => ({
    action: a.action,
    actor: a.actor_display,
    created_at: a.created_at,
  }));

  return (
    <>
      <TopBar
        brandHref={`/p/${slug}`}
        right={
          <Button asChild size="sm" variant="outline">
            <Link href={`/p/${slug}/manage`}><Pencil className="h-4 w-4" /> Manage content</Link>
          </Button>
        }
      />
      <main className="mx-auto max-w-3xl px-5 py-8">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">Settings — {view.portal.name}</h1>
        <SettingsClient portal={view.portal} members={members} audit={auditRows} />
      </main>
    </>
  );
}
