import type { Metadata } from "next";
import Link from "next/link";
import { getInviteInfo } from "@/lib/data/invites";
import { getPortalBySlug } from "@/lib/data/portals";
import { getUser, isGuest } from "@/lib/auth/permissions";
import { AuthShell } from "@/components/auth/auth-shell";
import { GuestStart } from "@/components/auth/guest-start";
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
    // Students can come in as guests with just a name (MEMORY D46). A
    // co-teacher link gives someone a share in running the class, so it needs
    // an account they can always sign back into.
    if (info.role === "student") {
      return (
        <AuthShell
          title={`Join ${info.portalName}`}
          subtitle="You've been invited as a student. Tell us your name and you're in."
          footer={
            <>
              Have an account?{" "}
              <Link href={`/login?next=/invite/${token}`} className="font-medium text-primary hover:underline">
                Sign in to join
              </Link>
            </>
          }
        >
          <GuestStart intent="learn" next={`/invite/${token}`} submitLabel="Join the class" />
        </AuthShell>
      );
    }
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

  if (info.role === "admin" && isGuest(user)) {
    return (
      <AuthShell
        title={`Join ${info.portalName}`}
        subtitle="Co-teacher links need a saved account, so you can always sign back in to the class you help run."
      >
        <Button asChild className="w-full">
          <Link href="/settings/account">Save your account</Link>
        </Button>
      </AuthShell>
    );
  }

  // Already in this class? Don't re-redeem — send them straight in. An admin
  // link still lets an existing student accept (to be promoted), so only treat
  // same-or-higher standing as "already a member".
  const existing = await getPortalBySlug(info.portalSlug);
  const currentRole =
    existing?.membership.kind === "member" && existing.membership.status === "active"
      ? existing.membership.role
      : null;
  const alreadyIn =
    currentRole === "owner" ||
    currentRole === "admin" ||
    (currentRole === "student" && info.role === "student");

  if (alreadyIn) {
    return (
      <AuthShell
        title={`You're already in ${info.portalName}`}
        subtitle={`You're a ${currentRole} in this class — no need to use this link again.`}
      >
        <Button asChild className="w-full">
          <Link href={`/p/${info.portalSlug}`}>Open class</Link>
        </Button>
      </AuthShell>
    );
  }

  const promoting = currentRole === "student" && info.role === "admin";
  return (
    <AuthShell
      title={`Join ${info.portalName}`}
      subtitle={
        promoting
          ? "Accept to become a co-teacher of this class."
          : `You've been invited to join as ${roleLabel}.`
      }
    >
      <AcceptButton
        token={token}
        auto={!promoting}
        label={promoting ? "Become a co-teacher" : `Join as ${info.role === "admin" ? "co-teacher" : "student"}`}
      />
    </AuthShell>
  );
}
