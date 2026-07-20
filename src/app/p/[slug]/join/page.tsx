import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { getPortalBySlug } from "@/lib/data/portals";
import { requireVerifiedOrRedirect } from "@/lib/auth/guards";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join class" };

type Props = { params: Promise<{ slug: string }> };

export default async function JoinPage({ params }: Props) {
  const { slug } = await params;
  const gate = await requireVerifiedOrRedirect(`/p/${slug}/join`);
  if (gate.redirect) redirect(gate.redirect);

  const view = await getPortalBySlug(slug);
  if (!view) notFound();

  // Already an active member? Go straight in.
  if (view.membership.kind === "member" && view.membership.status === "active") {
    redirect(`/p/${slug}`);
  }

  return (
    <AuthShell title={`Join ${view.portal.name}`} subtitle="Enter the class code your teacher shared.">
      <JoinForm slug={slug} />
    </AuthShell>
  );
}
