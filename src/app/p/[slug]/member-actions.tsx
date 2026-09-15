"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Tag, LogOut } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { setNicknameAction, leavePortalAction } from "@/lib/actions/members";

/** Unobtrusive member self-service, shown at the foot of the dashboard. */
export function MemberActions({
  portalId,
  role,
  nameMode,
}: {
  portalId: string;
  role: "owner" | "admin" | "student";
  nameMode: "full" | "first_initial" | "nickname";
}) {
  const router = useRouter();
  const [nickOpen, setNickOpen] = useState(false);
  const [pending, start] = useTransition();

  return (
    <div className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t pt-6 text-sm">
      {nameMode === "nickname" ? (
        <button
          onClick={() => setNickOpen(true)}
          className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <Tag className="h-4 w-4" /> Set leaderboard nickname
        </button>
      ) : null}
      {role !== "owner" ? (
        <button
          disabled={pending}
          onClick={() => {
            if (!confirm("Leave this class? You can rejoin later if allowed.")) return;
            start(async () => {
              const r = await leavePortalAction(portalId);
              if (r.ok) router.refresh();
              else toast(r.message, "error");
            });
          }}
          className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-danger disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" /> Leave class
        </button>
      ) : null}

      <Dialog open={nickOpen} onClose={() => setNickOpen(false)} title="Leaderboard nickname">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const r = await setNicknameAction(portalId, { nickname: String(fd.get("nickname") ?? "") });
              if (r.ok) { setNickOpen(false); toast("Nickname saved.", "success"); router.refresh(); } else toast(r.message, "error");
            });
          }}
        >
          <p className="text-sm text-muted-foreground">This is how you appear on the leaderboard.</p>
          <div>
            <Label htmlFor="nickname">Nickname</Label>
            <Input id="nickname" name="nickname" maxLength={30} required />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>Save nickname</Button>
        </form>
      </Dialog>
    </div>
  );
}
