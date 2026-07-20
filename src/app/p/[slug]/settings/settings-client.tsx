"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Chip } from "@/components/ui/chip";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FormError } from "@/components/auth/auth-shell";
import { ReauthDialog } from "@/components/auth/reauth-dialog";
import {
  updatePresentationAction,
  updateSettingsAction,
  regenerateCodeAction,
  transferOwnershipAction,
  softDeletePortalAction,
  restorePortalAction,
  purgePortalAction,
  exportPortalAction,
} from "@/lib/actions/portals";
import { changeRoleAction, setMemberStatusAction } from "@/lib/actions/members";
import { createBadgeAction, adjustXpAction } from "@/lib/actions/gamification";
import { setPortalImageAction } from "@/lib/actions/uploads";
import { ImageUpload } from "@/components/ui/image-upload";
import { publicAssetUrl } from "@/lib/storage-url";
import type { PortalPublic, PortalMember } from "@/lib/data/portals";
import type { ActionResult } from "@/lib/errors";

export function SettingsClient({
  portal,
  members,
  audit,
}: {
  portal: PortalPublic;
  members: PortalMember[];
  audit: { action: string; actor: string | null; created_at: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [reauth, setReauth] = useState<null | (() => void)>(null);

  const run = (fn: () => Promise<ActionResult<unknown>>, ok?: string) =>
    start(async () => {
      setMsg(null);
      const res = await fn();
      if (res.ok) { if (ok) setMsg(ok); router.refresh(); }
      else setMsg(res.message);
    });

  const isDeleted = !!portal.deleted_at;

  return (
    <div className="space-y-6">
      {msg ? (
        <div role="status" className="rounded-xl border bg-card px-4 py-2 text-sm">{msg}</div>
      ) : null}

      {/* Presentation */}
      <Card>
        <CardHeader><CardTitle>Presentation</CardTitle>
          <CardDescription>How your portal looks to everyone.</CardDescription></CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            run(() => updatePresentationAction(portal.id, {
              name: String(fd.get("name") ?? ""),
              description: String(fd.get("description") ?? "") || null,
              icon: String(fd.get("icon") ?? "") || null,
              accent: String(fd.get("accent") ?? "") || null,
            }), "Saved.");
          }}>
            <div className="grid grid-cols-[5rem_1fr] gap-3">
              <div><Label htmlFor="icon">Icon</Label><Input id="icon" name="icon" defaultValue={portal.icon ?? ""} placeholder="optional" maxLength={8} /></div>
              <div><Label htmlFor="name">Name</Label><Input id="name" name="name" defaultValue={portal.name} required /></div>
            </div>
            <div><Label htmlFor="description">Description</Label><Textarea id="description" name="description" defaultValue={portal.description ?? ""} /></div>
            <Button type="submit" disabled={pending}>Save presentation</Button>
          </form>

          <div className="mt-6 space-y-5 border-t pt-5">
            <div>
              <p className="text-sm font-medium">Class picture</p>
              <p className="mb-2 text-xs text-muted-foreground">A square logo shown next to the class name.</p>
              <ImageUpload
                currentUrl={publicAssetUrl(portal.icon_path)}
                pathPrefix={`${portal.id}/icon`}
                onPersist={(path) => setPortalImageAction(portal.id, "icon", path)}
                maxBytes={2 * 1024 * 1024}
                shape="square"
                label="Upload class picture"
              />
            </div>
            <div>
              <p className="text-sm font-medium">Cover image</p>
              <p className="mb-2 text-xs text-muted-foreground">A wide banner across the top of the portal.</p>
              <ImageUpload
                currentUrl={publicAssetUrl(portal.cover_path)}
                pathPrefix={`${portal.id}/cover`}
                onPersist={(path) => setPortalImageAction(portal.id, "cover", path)}
                maxBytes={5 * 1024 * 1024}
                shape="wide"
                label="Upload cover image"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Access & privacy */}
      <Card>
        <CardHeader><CardTitle>Access & privacy</CardTitle>
          <CardDescription>Owner-only. Controls who can view and join.</CardDescription></CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            run(() => updateSettingsAction(portal.id, {
              visibility: String(fd.get("visibility") ?? portal.visibility),
              join_mode: String(fd.get("join_mode") ?? portal.join_mode),
              leaderboard_visibility: String(fd.get("lb_vis") ?? portal.leaderboard_visibility),
              leaderboard_name_mode: String(fd.get("lb_name") ?? portal.leaderboard_name_mode),
            }), "Settings updated.");
          }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label htmlFor="visibility">Visibility</Label>
                <Select id="visibility" name="visibility" defaultValue={portal.visibility}>
                  <option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option>
                </Select></div>
              <div><Label htmlFor="join_mode">Joining</Label>
                <Select id="join_mode" name="join_mode" defaultValue={portal.join_mode}>
                  <option value="open">Open</option><option value="code">Class code</option><option value="invite">Invite only</option><option value="disabled">Closed</option>
                </Select></div>
              <div><Label htmlFor="lb_vis">Leaderboard visible to</Label>
                <Select id="lb_vis" name="lb_vis" defaultValue={portal.leaderboard_visibility}>
                  <option value="everyone">Everyone</option><option value="members">Members</option><option value="hidden">Hidden</option>
                </Select></div>
              <div><Label htmlFor="lb_name">Show names as</Label>
                <Select id="lb_name" name="lb_name" defaultValue={portal.leaderboard_name_mode}>
                  <option value="full">Full name</option><option value="first_initial">First name + initial</option><option value="nickname">Nickname</option>
                </Select></div>
            </div>
            <Button type="submit" disabled={pending}>Save settings</Button>
          </form>
        </CardContent>
      </Card>

      {/* Class code */}
      <Card>
        <CardHeader><CardTitle>Class code</CardTitle>
          <CardDescription>Students use this to join. Regenerating replaces the old one.</CardDescription></CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          {newCode ? (
            <Chip tone="primary" className="font-mono text-base">{newCode}</Chip>
          ) : (
            <span className="text-sm text-muted-foreground">Code is hidden for security.</span>
          )}
          <Button variant="outline" disabled={pending} onClick={() =>
            start(async () => {
              const res = await regenerateCodeAction(portal.id);
              if (res.ok) setNewCode(res.data.classCode); else setMsg(res.message);
            })}>
            Regenerate code
          </Button>
        </CardContent>
      </Card>

      {/* Members */}
      <Card>
        <CardHeader><CardTitle>Members</CardTitle>
          <CardDescription>{members.length} member{members.length === 1 ? "" : "s"}.</CardDescription></CardHeader>
        <CardContent>
          <ul className="divide-y">
            {members.map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center gap-2 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-xs font-semibold text-primary" aria-hidden>
                  {m.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={publicAssetUrl(m.avatar_url)!} alt="" className="h-full w-full object-cover" />
                  ) : (
                    m.display_name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{m.display_name}</span>
                <Chip tone={m.role === "owner" ? "success" : m.role === "admin" ? "primary" : "neutral"} className="capitalize">{m.role}</Chip>
                {m.status !== "active" ? <Chip tone="warning" className="capitalize">{m.status}</Chip> : null}
                {m.role !== "owner" ? (
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" disabled={pending}
                      onClick={() => run(() => changeRoleAction(portal.id, { user_id: m.user_id, role: m.role === "admin" ? "student" : "admin" }), "Role updated.")}>
                      {m.role === "admin" ? "Make student" : "Make admin"}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={pending}
                      onClick={() => run(() => setMemberStatusAction(portal.id, { user_id: m.user_id, status: m.status === "suspended" ? "active" : "suspended" }), "Updated.")}>
                      {m.status === "suspended" ? "Reactivate" : "Suspend"}
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Badges & rewards */}
      <Card>
        <CardHeader><CardTitle>Badges & rewards</CardTitle>
          <CardDescription>Create custom badges and make manual XP corrections.</CardDescription></CardHeader>
        <CardContent className="space-y-6">
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const rule = String(fd.get("rule_type") ?? "manual");
            const cfgNum = Number(fd.get("rule_num") ?? 0);
            const rule_config =
              rule === "n_approved" ? { n: cfgNum || 3 } : rule === "xp_milestone" ? { xp: cfgNum || 500 } : {};
            run(() => createBadgeAction(portal.id, {
              name: String(fd.get("name") ?? ""),
              icon: String(fd.get("icon") ?? "") || undefined,
              rule_type: rule,
              rule_config,
              xp_reward: Number(fd.get("xp_reward") ?? 0),
            }), "Badge created.");
            (e.target as HTMLFormElement).reset();
          }}>
            <div className="sm:col-span-2 text-sm font-medium">New badge</div>
            <div><Label htmlFor="b-name">Name</Label><Input id="b-name" name="name" required /></div>
            <div><Label htmlFor="b-icon">Icon URL</Label><Input id="b-icon" name="icon" placeholder="https://…/badge.png" maxLength={300} /></div>
            <div><Label htmlFor="b-rule">Unlock rule</Label>
              <Select id="b-rule" name="rule_type" defaultValue="manual">
                <option value="first_approved">First approved</option>
                <option value="n_approved">N approved</option>
                <option value="xp_milestone">XP milestone</option>
                <option value="early_bird">Early bird</option>
                <option value="manual">Manual</option>
              </Select></div>
            <div><Label htmlFor="b-num">N / XP (if used)</Label><Input id="b-num" name="rule_num" type="number" min={1} /></div>
            <div><Label htmlFor="b-xp">Bonus XP on unlock</Label><Input id="b-xp" name="xp_reward" type="number" min={0} defaultValue={0} /></div>
            <div className="flex items-end"><Button type="submit" variant="outline" disabled={pending}>Create badge</Button></div>
          </form>

          <form className="grid gap-3 sm:grid-cols-4" onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            run(() => adjustXpAction(portal.id, {
              user_id: String(fd.get("user_id") ?? ""),
              amount: Number(fd.get("amount") ?? 0),
              event_type: Number(fd.get("amount") ?? 0) < 0 ? "xp_reversal" : "owner_correction",
              reason: String(fd.get("reason") ?? ""),
              idempotency_key: crypto.randomUUID(),
            }), "XP adjusted.");
            (e.target as HTMLFormElement).reset();
          }}>
            <div className="sm:col-span-4 text-sm font-medium">Adjust XP</div>
            <div className="sm:col-span-2"><Label htmlFor="x-user">Member</Label>
              <Select id="x-user" name="user_id" defaultValue="" required>
                <option value="" disabled>Choose…</option>
                {members.filter((m) => m.status === "active").map((m) => (
                  <option key={m.user_id} value={m.user_id}>{m.display_name}</option>
                ))}
              </Select></div>
            <div><Label htmlFor="x-amt">Amount (±)</Label><Input id="x-amt" name="amount" type="number" required /></div>
            <div className="flex items-end"><Button type="submit" variant="outline" disabled={pending}>Apply</Button></div>
            <div className="sm:col-span-4"><Label htmlFor="x-reason">Reason (required)</Label><Input id="x-reason" name="reason" required /></div>
          </form>
        </CardContent>
      </Card>

      {/* Data & activity */}
      <Card>
        <CardHeader><CardTitle>Data & activity</CardTitle>
          <CardDescription>Export your data and review recent owner-visible activity.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <Button variant="outline" disabled={pending} onClick={() =>
            start(async () => {
              const res = await exportPortalAction(portal.id);
              if (!res.ok) { setMsg(res.message); return; }
              const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url; a.download = `${portal.slug}-export.json`; a.click();
              URL.revokeObjectURL(url);
            })}>
            Export portal data (JSON)
          </Button>

          <div>
            <p className="mb-2 text-sm font-medium">Recent activity</p>
            {audit.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet.</p>
            ) : (
              <ul className="divide-y text-sm">
                {audit.map((a, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{a.action.replace(/[._]/g, " ")}</span>
                      {a.actor ? <span className="text-muted-foreground"> · {a.actor}</span> : null}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {new Date(a.created_at).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-danger/30">
        <CardHeader><CardTitle className="text-danger">Danger zone</CardTitle>
          <CardDescription>These actions are owner-only and require confirmation.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <FormError message={null} />
          {/* Transfer ownership */}
          <div className="flex flex-wrap items-center gap-2">
            <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const target = String(fd.get("new_owner") ?? "");
              if (!target) return;
              setReauth(() => () => run(() => transferOwnershipAction(portal.id, { new_owner_user_id: target }), "Ownership transferred."));
            }}>
              <Select name="new_owner" className="w-48" defaultValue="">
                <option value="" disabled>Transfer ownership to…</option>
                {members.filter((m) => m.role !== "owner" && m.status === "active").map((m) => (
                  <option key={m.user_id} value={m.user_id}>{m.display_name}</option>
                ))}
              </Select>
              <Button type="submit" variant="outline" disabled={pending}>Transfer</Button>
            </form>
          </div>

          {/* Delete / restore / purge */}
          {isDeleted ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone="warning">This portal is deleted</Chip>
                <Button variant="outline" disabled={pending}
                  onClick={() => run(() => restorePortalAction(portal.id), "Portal restored.")}>Restore</Button>
              </div>
              <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const confirm_slug = String(fd.get("confirm_slug") ?? "");
                setReauth(() => () => run(() => purgePortalAction(portal.id, { confirm_slug }), "Portal permanently deleted."));
              }}>
                <Input name="confirm_slug" placeholder={`type "${portal.slug}" to purge`} className="w-56" />
                <Button type="submit" variant="danger" disabled={pending}>Delete forever</Button>
              </form>
              <p className="text-xs text-muted-foreground">Purging permanently erases the portal and all its data. This cannot be undone.</p>
            </div>
          ) : (
            <Button variant="danger" disabled={pending}
              onClick={() => { if (confirm("Delete this portal? You can restore it afterwards.")) run(() => softDeletePortalAction(portal.id), "Portal deleted."); }}>
              Delete portal
            </Button>
          )}
        </CardContent>
      </Card>

      <ReauthDialog
        open={reauth !== null}
        onClose={() => setReauth(null)}
        onConfirmed={() => { const fn = reauth; setReauth(null); fn?.(); }}
      />
    </div>
  );
}
