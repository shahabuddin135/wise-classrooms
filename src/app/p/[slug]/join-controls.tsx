"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { joinPortalAction } from "@/lib/actions/members";

/**
 * Join affordance for viewers. Open join happens inline; code/invite route to
 * the dedicated join page. Unauthenticated users are sent to sign in first.
 */
export function JoinControls({
  slug,
  joinMode,
  isAuthenticated,
}: {
  slug: string;
  joinMode: "open" | "code" | "invite" | "disabled";
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (!isAuthenticated) {
    // A student arriving from a class link can be in with just a name (MEMORY
    // D46); code classes still ask for the code on the next page.
    const canJoin = joinMode === "open" || joinMode === "code";
    const after = joinMode === "code" ? `/p/${slug}/join` : `/p/${slug}`;
    return (
      <>
        {canJoin ? (
          <Button asChild>
            <Link href={`/start?intent=learn&next=${encodeURIComponent(after)}`}>Join as a guest</Link>
          </Button>
        ) : null}
        <Button asChild variant={canJoin ? "outline" : "default"}>
          <Link href={`/login?next=/p/${slug}`}>Sign in</Link>
        </Button>
      </>
    );
  }

  if (joinMode === "disabled") {
    return <span className="text-sm text-muted-foreground">Joining is closed.</span>;
  }
  if (joinMode === "invite") {
    return <span className="text-sm text-muted-foreground">Invitation only.</span>;
  }
  if (joinMode === "code") {
    return (
      <Button asChild>
        <Link href={`/p/${slug}/join`}>Join class</Link>
      </Button>
    );
  }

  // open
  return (
    <Button
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await joinPortalAction({ slug });
          if (res.ok) router.refresh();
        })
      }
    >
      {pending ? "Joining…" : "Join class"}
    </Button>
  );
}
