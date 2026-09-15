"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { redeemInviteAction } from "@/lib/actions/invites";

export function AcceptButton({
  token,
  label,
  auto = false,
}: {
  token: string;
  label: string;
  auto?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const fired = useRef(false);

  function join() {
    if (fired.current) return;
    fired.current = true;
    start(async () => {
      const res = await redeemInviteAction(token);
      if (res.ok) {
        toast("Welcome to the class!", "success");
        router.push(`/p/${res.data.slug}`);
        router.refresh();
      } else {
        fired.current = false; // allow a manual retry
        toast(res.message, "error");
      }
    });
  }

  // Signed in and arrived via the invite → join automatically, no extra click.
  useEffect(() => {
    if (auto) join();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  if (auto) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Joining you in…
      </div>
    );
  }

  return (
    <Button className="w-full" disabled={pending} onClick={join}>
      {pending ? "Joining…" : label}
    </Button>
  );
}
