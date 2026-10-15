"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Copy,
  GraduationCap,
  Link2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Panel, EmptyState } from "@/components/shell/page-header";
import { RowMenu } from "@/components/content/content-sheet";
import { LocalTime } from "@/components/ui/local-time";
import { toast } from "@/components/ui/toast";
import { publicAssetUrl } from "@/lib/storage-url";
import { changeRoleAction, setMemberStatusAction } from "@/lib/actions/members";
import { regenerateCodeAction } from "@/lib/actions/portals";
import { createInviteAction, revokeInviteAction } from "@/lib/actions/invites";
import type { PortalMember } from "@/lib/data/portals";
import type { InviteRow } from "@/lib/data/invites";
import type { ActionResult } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { StatTile, ToneBadge } from "@/components/ui/tone";
import { SECTION_TONE, personTone } from "@/lib/ui/tones";
import { Radio, UserCog } from "@/components/icons";

async function copy(text: string, what = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} to clipboard`, "success");
  } catch {
    toast("Couldn't copy. Select the text and copy it manually.", "error");
  }
}

type Filter = "all" | "students" | "teachers" | "suspended";
type Confirm =
  | { kind: "suspend"; member: PortalMember }
  | { kind: "revoke"; invite: InviteRow }
  | { kind: "regenerate" }
  | null;

const ROLE_RANK = { owner: 0, admin: 1, student: 2 } as const;

/** Teachers wear the brand, students are neutral, so a roster reads as two groups. */
const ROLE_TONE = { owner: "tone-brand", admin: "tone-brand", student: "tone-neutral" } as const;

export function MembersPanel({
  portalId,
  slug,
  isOwner,
  members,
  invites,
  activeIds,
}: {
  portalId: string;
  slug: string;
  isOwner: boolean;
  members: PortalMember[];
  invites: InviteRow[];
  /** Students seen in the last few minutes. */
  activeIds: string[];
}) {
  const [pending, start] = useTransition();
  const [code, setCode] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [confirm, setConfirm] = useState<Confirm>(null);
  const active = useMemo(() => new Set(activeIds), [activeIds]);

  const run = (fn: () => Promise<ActionResult<unknown>>, ok: string) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast(ok, "success");
      else toast(res.message, "error");
    });

  const newInvite = (role: "student" | "admin") =>
    start(async () => {
      const res = await createInviteAction(portalId, { role });
      if (res.ok) await copy(res.data.url, role === "admin" ? "Co-teacher link copied" : "Student link copied");
      else toast(res.message, "error");
    });

  const counts = {
    all: members.length,
    students: members.filter((m) => m.role === "student" && m.status === "active").length,
    teachers: members.filter((m) => m.role !== "student").length,
    suspended: members.filter((m) => m.status === "suspended").length,
  };

  const shown = members
    .filter((m) => {
      if (filter === "students" && !(m.role === "student" && m.status === "active")) return false;
      if (filter === "teachers" && m.role === "student") return false;
      if (filter === "suspended" && m.status !== "suspended") return false;
      const q = query.trim().toLowerCase();
      return !q || m.display_name.toLowerCase().includes(q) || (m.username ?? "").toLowerCase().includes(q);
    })
    .sort(
      (a, b) =>
        ROLE_RANK[a.role] - ROLE_RANK[b.role] ||
        Number(active.has(b.user_id)) - Number(active.has(a.user_id)) ||
        a.display_name.localeCompare(b.display_name)
    );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Students" value={counts.students} icon={GraduationCap} tone={ROLE_TONE.student} />
        <StatTile label="Active now" value={activeIds.length} icon={Radio} tone="tone-success" />
        <StatTile label="Teachers" value={counts.teachers} icon={UserCog} tone={ROLE_TONE.admin} />
        <StatTile label="Invite links" value={invites.length} icon={Link2} tone="tone-neutral" />
      </div>

      <Panel
        title="Invite people"
        description="Share the class link and code, or a direct invite link"
        id="tour-invite"
        tone={SECTION_TONE.members}
        icon={UserPlus}
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-tone-line bg-tone-soft/40 p-3">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-tone">Class link</p>
              <div className="mt-1.5 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate text-[13px]">/p/{slug}</code>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => copy(`${window.location.origin}/p/${slug}`, "Class link copied")}
                >
                  <Link2 aria-hidden /> Copy
                </Button>
              </div>
            </div>
            <div className="rounded-md border border-tone-line bg-tone-soft/40 p-3">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-tone">Class code</p>
              <div className="mt-1.5 flex items-center gap-2">
                {code ? (
                  <button
                    type="button"
                    onClick={() => copy(code, "Code copied")}
                    className="min-w-0 flex-1 text-left font-mono text-[15px] font-semibold tracking-widest text-tone"
                    title="Copy code"
                  >
                    {code}
                  </button>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
                    Hidden for security
                  </span>
                )}
                <Button size="xs" variant="outline" disabled={pending} onClick={() => setConfirm({ kind: "regenerate" })}>
                  <RefreshCw aria-hidden /> New code
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={pending} onClick={() => newInvite("student")}>
              <GraduationCap aria-hidden /> New student link
            </Button>
            {isOwner ? (
              <Button size="sm" variant="outline" disabled={pending} onClick={() => newInvite("admin")}>
                <UserPlus aria-hidden /> New co-teacher link
              </Button>
            ) : null}
          </div>

          {invites.length > 0 ? (
            <ul className="divide-y rounded-md border">
              {invites.map((inv) => (
                <li key={inv.id} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                  <ToneBadge tone={inv.role === "admin" ? ROLE_TONE.admin : ROLE_TONE.student} icon={inv.role === "admin" ? UserCog : GraduationCap}>
                    {inv.role === "admin" ? "Co-teacher" : "Student"}
                  </ToneBadge>
                  <span className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">
                    Used {inv.uses}
                    {inv.max_uses ? ` of ${inv.max_uses}` : ""}
                    {inv.expires_at ? (
                      <>
                        {" · expires "}
                        <LocalTime iso={inv.expires_at} style="date" />
                      </>
                    ) : null}
                  </span>
                  <Button size="icon-sm" variant="ghost" onClick={() => copy(inv.url, "Invite link copied")} aria-label="Copy invite link">
                    <Copy aria-hidden />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    className="text-muted-foreground hover:text-danger"
                    onClick={() => setConfirm({ kind: "revoke", invite: inv })}
                    aria-label="Revoke invite link"
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Panel>

      <Panel
        title="Members"
        description="Email addresses are never shown"
        tone={SECTION_TONE.members}
        icon={Users}
        bodyClassName="p-0"
        actions={
          <div className="relative hidden sm:block">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by name"
              aria-label="Filter members by name"
              className="h-8 w-48 pl-7 text-[13px]"
            />
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2">
          <div role="tablist" aria-label="Member filter" className="inline-flex rounded-md bg-muted p-0.5">
            {(
              [
                ["all", "All"],
                ["students", "Students"],
                ["teachers", "Teachers"],
                ["suspended", "Suspended"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={cn(
                  "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[12px] font-medium transition-colors",
                  filter === id ? "bg-card text-tone shadow-xs" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
                <span className="tabular text-[11px] text-muted-foreground">{counts[id]}</span>
              </button>
            ))}
          </div>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name"
            aria-label="Filter members by name"
            className="h-8 flex-1 text-[13px] sm:hidden"
          />
        </div>

        {shown.length === 0 ? (
          <EmptyState icon={<Users />} title={query ? "No one matches that name" : "No members here"} />
        ) : (
          <ul className="divide-y">
            {shown.map((m) => {
              const isTeacher = m.role !== "student";
              const online = active.has(m.user_id);
              // Owners manage everyone; admins manage students only. The server
              // enforces the same rule — this just hides menus that would fail.
              const canManage = m.role !== "owner" && (isOwner || m.role === "student");
              return (
                <li key={m.user_id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="relative shrink-0">
                    <span
                      className={cn(
                        isTeacher ? ROLE_TONE.admin : personTone(m.user_id),
                        "flex size-8 items-center justify-center overflow-hidden rounded-full bg-tone-soft text-[12px] font-bold text-tone ring-1 ring-tone-line"
                      )}
                      aria-hidden
                    >
                      {m.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={publicAssetUrl(m.avatar_url)!} alt="" className="size-full object-cover" />
                      ) : (
                        m.display_name.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    {online ? (
                      <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-success ring-2 ring-card" aria-label="Active now" />
                    ) : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate font-medium", m.status === "suspended" && "text-muted-foreground")}>
                      {m.display_name}
                    </p>
                    <p className="truncate text-[12px] text-muted-foreground">
                      {m.username ? `@${m.username}` : online ? "Active now" : m.joined_at ? <>Joined <LocalTime iso={m.joined_at} style="date" /></> : " "}
                    </p>
                  </div>
                  {m.status !== "active" ? (
                    <ToneBadge tone="tone-danger" className="capitalize">
                      {m.status}
                    </ToneBadge>
                  ) : null}
                  {m.is_guest ? (
                    // Their work lives on one device until they save (MEMORY D46).
                    <ToneBadge tone="tone-warning" title="Using a guest account. Their work is kept on one device until they save it.">
                      Guest
                    </ToneBadge>
                  ) : null}
                  <ToneBadge
                    tone={ROLE_TONE[m.role]}
                    solid={m.role === "owner"}
                    icon={m.role === "student" ? GraduationCap : UserCog}
                    className="hidden sm:inline-flex"
                  >
                    {m.role === "admin" ? "Co-teacher" : m.role === "owner" ? "Owner" : "Student"}
                  </ToneBadge>
                  {canManage ? (
                    <RowMenu label={`Manage ${m.display_name}`} disabled={pending}>
                      {isOwner ? (
                        <DropdownMenuItem
                          onSelect={() =>
                            run(
                              () =>
                                changeRoleAction(portalId, {
                                  user_id: m.user_id,
                                  role: m.role === "admin" ? "student" : "admin",
                                }),
                              m.role === "admin" ? "Now a student" : "Now a co-teacher"
                            )
                          }
                        >
                          <ShieldCheck aria-hidden /> {m.role === "admin" ? "Make student" : "Make co-teacher"}
                        </DropdownMenuItem>
                      ) : null}
                      {isOwner ? <DropdownMenuSeparator /> : null}
                      {m.status === "suspended" ? (
                        <DropdownMenuItem
                          onSelect={() =>
                            run(() => setMemberStatusAction(portalId, { user_id: m.user_id, status: "active" }), "Access restored")
                          }
                        >
                          <RefreshCw aria-hidden /> Restore access
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem variant="destructive" onSelect={() => setConfirm({ kind: "suspend", member: m })}>
                          <UserMinus aria-hidden /> Suspend
                        </DropdownMenuItem>
                      )}
                    </RowMenu>
                  ) : (
                    <span className="size-7 shrink-0" aria-hidden />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "suspend"
                ? `Suspend ${confirm.member.display_name}?`
                : confirm?.kind === "revoke"
                  ? "Revoke this invite link?"
                  : "Create a new class code?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "suspend"
                ? "They lose access to this class until you restore it. Their work and XP are kept."
                : confirm?.kind === "revoke"
                  ? "The link stops working immediately. People who already joined keep their access."
                  : "The current code stops working right away. Anyone who hasn't joined yet will need the new one."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={confirm?.kind === "regenerate" ? undefined : "bg-danger text-white hover:bg-danger/90"}
              onClick={() => {
                const c = confirm;
                if (!c) return;
                if (c.kind === "suspend") {
                  run(() => setMemberStatusAction(portalId, { user_id: c.member.user_id, status: "suspended" }), "Member suspended");
                } else if (c.kind === "revoke") {
                  run(() => revokeInviteAction(portalId, c.invite.id), "Invite link revoked");
                } else {
                  start(async () => {
                    const res = await regenerateCodeAction(portalId);
                    if (res.ok) {
                      setCode(res.data.classCode);
                      toast("New class code ready", "success");
                    } else toast(res.message, "error");
                  });
                }
              }}
            >
              {confirm?.kind === "suspend" ? "Suspend" : confirm?.kind === "revoke" ? "Revoke" : "Create new code"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

