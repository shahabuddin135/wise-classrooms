import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireParticipantOrRedirect } from "@/lib/auth/guards";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { CreatePortalForm } from "./create-portal-form";

export const metadata: Metadata = { title: "Create a classroom" };

export default async function NewPortalPage() {
  const gate = await requireParticipantOrRedirect("/classrooms/new");
  if (gate.redirect) redirect(gate.redirect);

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        crumbs={[{ label: "Classrooms", href: "/me" }, { label: "New" }]}
        title="Create a classroom"
        description="One place for your class. You can change everything later."
      />
      <Panel>
        <CreatePortalForm />
      </Panel>
    </div>
  );
}
