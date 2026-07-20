"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { redeemInviteAction } from "@/lib/actions/invites";

export function AcceptButton({ token, label }: { token: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      className="w-full"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await redeemInviteAction(token);
          if (res.ok) {
            toast("Welcome to the class!", "success");
            router.push(`/p/${res.data.slug}`);
            router.refresh();
          } else {
            toast(res.message, "error");
          }
        })
      }
    >
      {pending ? "Joining…" : label}
    </Button>
  );
}
