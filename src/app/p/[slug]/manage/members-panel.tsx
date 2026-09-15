"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Link2, UserPlus, GraduationCap, RefreshCw } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { toast } from "@/components/ui/toast";
import { publicAssetUrl } from "@/lib/storage-url";
import { changeRoleAction, setMemberStatusAction } from "@/lib/actions/members";
import { regenerateCodeAction } from "@/lib/actions/portals";
import { createInviteAction, revokeInviteAction } from "@/lib/actions/invites";
import type { PortalMember } from "@/lib/data/portals";
import type { InviteRow } from "@/lib/data/invites";
import type { ActionResult } from "@/lib/errors";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied to clipboard.", "success");
  } catch {
    toast("Couldn't copy — long-press to copy manually.", "error");
  }
}

export function MembersPanel({
  portalId,
  slug,
  isOwner,
  members,
  invites,
}: {
  portalId: string;
  slug: string;
  isOwner: boolean;
  members: PortalMember[];
  invites: InviteRow[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [code, setCode] = useState<string | null>(null);

  const run = (fn: () => Promise<ActionResult<unknown>>, ok?: string) =>
    start(async () => {
      const res = await fn();
      if (res.ok) { if (ok) toast(ok, "success"); router.refresh(); }
      else toast(res.message, "error");
    });

  const joinLink = typeof window !== "undefined" ? `${window.location.origin}/p/${slug}` : `/p/${slug}`;

  return (
    <div className="space-y-6">
      {/* Invite */}
      <Card id="tour-invite">
        <CardHeader>
          <CardTitle>Invite people</CardTitle>
          <CardDescription>Share a link, or hand out the class code. Co-teacher invites are owner-only.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await createInviteAction(portalId, { role: "student" });
                  if (res.ok) { await copy(res.data.url); router.refresh(); }
                  else toast(res.message, "error");
                })}
            >
              <GraduationCap className="h-4 w-4" /> Invite students (link)
            </Button>
            {isOwner ? (
              <Button
                variant="outline"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await createInviteAction(portalId, { role: "admin" });
                    if (res.ok) { await copy(res.data.url); router.refresh(); }
                    else toast(res.message, "error");
                  })}
              >
                <UserPlus className="h-4 w-4" /> Invite co-teacher (link)
              </Button>
            ) : null}
            <Button variant="outline" disabled={pending} onClick={() => copy(joinLink)}>
              <Link2 className="h-4 w-4" /> Copy class link
            </Button>
          </div>

          {/* Class code */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/40 p-3 text-sm">
            <span className="text-muted-foreground">Class code:</span>
            {code ? (
              <Chip tone="primary" className="font-mono text-base">{code}</Chip>
            ) : (
              <span className="text-muted-foreground">hidden for security</span>
            )}
            <Button size="sm" variant="ghost" disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await regenerateCodeAction(portalId);
                  if (res.ok) { setCode(res.data.classCode); toast("New code generated.", "success"); }
                  else toast(res.message, "error");
                })}>
              <RefreshCw className="h-4 w-4" /> Regenerate
            </Button>
          </div>

          {/* Active invite links */}
          {invites.length > 0 ? (
            <ul className="divide-y rounded-xl border">
              {invites.map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                  <Chip tone={inv.role === "admin" ? "primary" : "neutral"} className="capitalize">
                    {inv.role === "admin" ? "co-teacher" : "student"}
                  </Chip>
                  <span className="text-xs text-muted-foreground">
                    used {inv.uses}{inv.max_uses ? `/${inv.max_uses}` : ""}
                    {inv.expires_at ? ` · expires ${new Date(inv.expires_at).toLocaleDateString()}` : ""}
                  </span>
                  <span className="flex-1" />
                  <Button size="sm" variant="ghost" onClick={() => copy(inv.url)} aria-label="Copy link"><Copy className="h-4 w-4" /></Button>
                  <ConfirmButton
                    variant="delete"
                    iconOnly
                    label="Revoke invite"
                    title="Revoke this invite link?"
                    body="The link will stop working immediately. People who already joined keep their access."
                    confirmLabel="Revoke"
                    action={() => revokeInviteAction(portalId, inv.id)}
                    onDone={() => { toast("Invite revoked.", "success"); router.refresh(); }}
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>

      {/* Members */}
      <Card>
        <CardHeader>
          <CardTitle>Members ({members.length})</CardTitle>
          <CardDescription>Manage roles and access. Email addresses are never shown.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {members.map((m) => {
              const isTeacher = m.role === "owner" || m.role === "admin";
              return (
              <li
                key={m.user_id}
                className={`flex flex-wrap items-center gap-2 px-2 py-2.5 ${isTeacher ? "rounded-lg bg-primary-soft/50" : ""}`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold ${isTeacher ? "bg-primary text-primary-foreground ring-2 ring-primary/30" : "bg-muted text-muted-foreground"}`} aria-hidden>
                  {m.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={publicAssetUrl(m.avatar_url)!} alt="" className="h-full w-full object-cover" />
                  ) : (m.display_name.slice(0, 1).toUpperCase())}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {m.display_name}
                  {isTeacher ? <GraduationCap className="ml-1.5 inline h-3.5 w-3.5 text-primary align-text-bottom" aria-label="Teacher" /> : null}
                </span>
                <Chip tone={m.role === "owner" ? "success" : m.role === "admin" ? "primary" : "neutral"} className="capitalize">{m.role}</Chip>
                {m.status !== "active" ? <Chip tone="warning" className="capitalize">{m.status}</Chip> : null}
                {m.role !== "owner" ? (
                  <div className="flex gap-1">
                    {isOwner ? (
                      <Button size="sm" variant="ghost" disabled={pending}
                        onClick={() => run(() => changeRoleAction(portalId, { user_id: m.user_id, role: m.role === "admin" ? "student" : "admin" }), "Role updated.")}>
                        {m.role === "admin" ? "Make student" : "Make admin"}
                      </Button>
                    ) : null}
                    {m.status === "suspended" ? (
                      <Button size="sm" variant="ghost" disabled={pending}
                        onClick={() => run(() => setMemberStatusAction(portalId, { user_id: m.user_id, status: "active" }), "Member reactivated.")}>
                        <RefreshCw className="h-4 w-4" /> Reactivate
                      </Button>
                    ) : (
                      <ConfirmButton
                        variant="suspend"
                        label="Suspend"
                        title={`Suspend ${m.display_name}?`}
                        body="They'll lose access to this class until you reactivate them. You can undo this anytime."
                        confirmLabel="Suspend"
                        disabled={pending}
                        action={() => setMemberStatusAction(portalId, { user_id: m.user_id, status: "suspended" })}
                        onDone={() => { toast("Member suspended.", "success"); router.refresh(); }}
                      />
                    )}
                  </div>
                ) : null}
              </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
