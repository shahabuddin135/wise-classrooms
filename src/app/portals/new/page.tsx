import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { requireVerifiedOrRedirect } from "@/lib/auth/guards";
import { CreatePortalForm } from "./create-portal-form";

export const metadata: Metadata = { title: "Create a portal" };

export default async function NewPortalPage() {
  const gate = await requireVerifiedOrRedirect();
  if (gate.redirect) redirect(gate.redirect);

  return (
    <AuthShell
      title="Create a portal"
      subtitle="One clear page for your class. You can change everything later."
    >
      <CreatePortalForm />
    </AuthShell>
  );
}
