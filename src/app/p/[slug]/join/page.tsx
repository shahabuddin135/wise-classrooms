import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireParticipantOrRedirect } from "@/lib/auth/guards";
import { KeyRound } from "@/components/icons";
import { PageHeader } from "@/components/shell/page-header";
import { JoinForm } from "./join-form";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Join class" };

type Props = { params: Promise<{ slug: string }> };

export default async function JoinPage({ params }: Props) {
  const { slug } = await params;
  const gate = await requireParticipantOrRedirect(`/p/${slug}/join`);
  if (gate.redirect) redirect(gate.redirect);

  const ctx = await portalContext(slug);
  // Already an active member? Go straight in.
  if (ctx.activeMember) redirect(`/p/${slug}`);

  return (
    <div className="mx-auto max-w-md">
      <PageHeader crumbs={ctx.crumbs([{ label: "Join" }])} title={`Join ${ctx.portal.name}`} />
      <div className="rounded-lg border bg-card p-5 sm:p-6">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
            <KeyRound className="size-4.5" aria-hidden />
          </span>
          <div>
            <p className="font-medium">Enter your class code</p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Your teacher shares a 6-character code. Joining lets you submit work and track your progress.
            </p>
          </div>
        </div>
        <JoinForm slug={slug} />
      </div>
    </div>
  );
}
