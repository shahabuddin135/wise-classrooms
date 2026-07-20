import type { Metadata } from "next";
import Link from "next/link";
import { getInviteInfo } from "@/lib/data/invites";
import { getUser } from "@/lib/auth/permissions";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { AcceptButton } from "./accept-button";

export const metadata: Metadata = { title: "Join a class" };

type Props = { params: Promise<{ token: string }> };

export default async function InvitePage({ params }: Props) {
  const { token } = await params;
  const info = await getInviteInfo(token);

  if (!info || !info.valid) {
    return (
      <AuthShell title="Invite not available" subtitle="This link may have expired or been used up.">
        <Button asChild className="w-full">
          <Link href="/">Go home</Link>
        </Button>
      </AuthShell>
    );
  }

  const user = await getUser();
  const roleLabel = info.role === "admin" ? "a co-teacher" : "a student";

  if (!user) {
    return (
      <AuthShell
        title={`Join ${info.portalName}`}
        subtitle={`You've been invited as ${roleLabel}. Sign in or create an account to join.`}
      >
        <div className="space-y-3">
          <Button asChild className="w-full">
            <Link href={`/login?next=/invite/${token}`}>Sign in to join</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href={`/signup?next=/invite/${token}`}>Create an account</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={`Join ${info.portalName}`}
      subtitle={`You've been invited to join as ${roleLabel}.`}
    >
      <AcceptButton token={token} label={`Join as ${info.role === "admin" ? "co-teacher" : "student"}`} />
    </AuthShell>
  );
}
