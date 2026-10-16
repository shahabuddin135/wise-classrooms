"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HelpCircle, LogOut, MoreHorizontal, Settings2, Tag, Users } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { startTour } from "@/components/portal/onboarding-tour";
import { setNicknameAction, leavePortalAction } from "@/lib/actions/members";

/**
 * The "…" beside Share on a classroom's overview: the tour, the teacher's
 * shortcuts, and a member's own settings for this classroom (their leaderboard
 * nickname, leaving). Renders nothing when there is nothing to offer.
 */
export function ClassroomMoreMenu({
  portalId,
  slug,
  role,
  nameMode,
  isAdmin,
}: {
  portalId: string;
  slug: string;
  /** Null for someone who is not a member (a visitor, or a developer viewing). */
  role: "owner" | "admin" | "student" | null;
  nameMode: "full" | "first_initial" | "nickname";
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [nickOpen, setNickOpen] = useState(false);
  const [pending, start] = useTransition();

  const tour = isAdmin ? "teacher" : role === "student" ? "student" : null;
  const canNickname = role === "student" && nameMode === "nickname";
  const canLeave = role !== null && role !== "owner";
  if (!tour && !isAdmin && !canNickname && !canLeave) return null;

  const leave = () => {
    if (!confirm("Leave this class? You can rejoin later if allowed.")) return;
    start(async () => {
      const r = await leavePortalAction(portalId);
      if (r.ok) router.refresh();
      else toast(r.message, "error");
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" className="size-10" aria-label="More for this classroom" disabled={pending}>
            <MoreHorizontal aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {tour ? (
            <DropdownMenuItem onSelect={() => setTimeout(() => startTour(tour), 150)}>
              <HelpCircle aria-hidden /> Take the tour
            </DropdownMenuItem>
          ) : null}
          {isAdmin ? (
            <>
              <DropdownMenuItem asChild>
                <Link href={`/p/${slug}/members`}>
                  <Users aria-hidden /> Members and invites
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/p/${slug}/settings`}>
                  <Settings2 aria-hidden /> Classroom settings
                </Link>
              </DropdownMenuItem>
            </>
          ) : null}
          {canNickname ? (
            <DropdownMenuItem onSelect={() => setNickOpen(true)}>
              <Tag aria-hidden /> Leaderboard nickname
            </DropdownMenuItem>
          ) : null}
          {canLeave ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={leave}>
                <LogOut aria-hidden /> Leave class
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <Modal open={nickOpen} onClose={() => setNickOpen(false)} title="Leaderboard nickname">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const r = await setNicknameAction(portalId, { nickname: String(fd.get("nickname") ?? "") });
              if (r.ok) {
                setNickOpen(false);
                toast("Nickname saved.", "success");
                router.refresh();
              } else toast(r.message, "error");
            });
          }}
        >
          <p className="text-sm text-muted-foreground">This is how you appear on the leaderboard.</p>
          <div>
            <Label htmlFor="nickname">Nickname</Label>
            <Input id="nickname" name="nickname" maxLength={30} required />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            Save nickname
          </Button>
        </form>
      </Modal>
    </>
  );
}
