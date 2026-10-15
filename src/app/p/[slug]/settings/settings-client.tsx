"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Award, Clock, Download, ImageIcon, Settings2, ShieldCheck, Star, Trash2, Undo } from "@/components/icons";
import { ToneIcon } from "@/components/ui/tone";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { ReauthDialog } from "@/components/auth/reauth-dialog";
import { Panel } from "@/components/shell/page-header";
import { LocalTime } from "@/components/ui/local-time";
import { toast } from "@/components/ui/toast";
import {
  updatePresentationAction,
  updateSettingsAction,
  transferOwnershipAction,
  softDeletePortalAction,
  restorePortalAction,
  purgePortalAction,
  exportPortalAction,
} from "@/lib/actions/portals";
import { createBadgeAction, adjustXpAction } from "@/lib/actions/gamification";
import { setPortalImageAction } from "@/lib/actions/uploads";
import { ImageUpload } from "@/components/ui/image-upload";
import { publicAssetUrl } from "@/lib/storage-url";
import type { PortalPublic, PortalMember } from "@/lib/data/portals";
import type { ActionResult } from "@/lib/errors";

/** A label + control row, Supabase-settings style: label left, control right. */
function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-6">
      <div>
        <Label htmlFor={htmlFor}>{label}</Label>
        {hint ? <p className="mt-0.5 text-[12px] text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function FormFooter({ pending, label = "Save" }: { pending: boolean; label?: string }) {
  return (
    <div className="-mx-4 -mb-4 mt-4 flex justify-end border-t bg-muted/30 px-4 py-2.5">
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : label}
      </Button>
    </div>
  );
}

type Confirm = { kind: "delete" } | { kind: "transfer"; userId: string; name: string } | null;

export function SettingsClient({
  portal,
  members,
  audit,
  isOwner,
}: {
  portal: PortalPublic;
  members: PortalMember[];
  audit: { action: string; actor: string | null; created_at: string }[];
  /** Owner-only sections are hidden for co-teachers (the server enforces it regardless). */
  isOwner: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reauth, setReauth] = useState<null | (() => void)>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [rule, setRule] = useState("manual");

  // Actions revalidate the portal themselves, so there's no refresh to wait on.
  const run = (fn: () => Promise<ActionResult<unknown>>, ok: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast(ok, "success");
        after?.();
      } else toast(res.message, "error");
    });

  const isDeleted = !!portal.deleted_at;
  const others = members.filter((m) => m.role !== "owner" && m.status === "active");

  return (
    <div className="space-y-4">
      {!isOwner ? (
        <p className="rounded-md border bg-muted/50 px-3 py-2 text-[13px] text-muted-foreground">
          As a co-teacher you can change how the class looks and create badges. Access, XP corrections, data export
          and deletion are managed by the class owner.
        </p>
      ) : null}

      {isDeleted ? (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-warning/40 bg-warning/5 px-4 py-3 text-[13px]">
          <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
          <p className="min-w-0 flex-1">
            <span className="font-medium">This class is deleted.</span> Students can&apos;t open it. Restore it, or
            erase it permanently below.
          </p>
          {isOwner ? (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => restorePortalAction(portal.id), "Class restored")}>
              <Undo aria-hidden /> Restore
            </Button>
          ) : null}
        </div>
      ) : null}

      <Panel title="General" description="How the class appears to everyone" tone="tone-brand" icon={Settings2}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            // Only the fields this form owns — sending accent: null here used to
            // erase a class's accent every time its name was saved.
            run(
              () =>
                updatePresentationAction(portal.id, {
                  name: String(fd.get("name") ?? ""),
                  description: String(fd.get("description") ?? "") || null,
                  icon: String(fd.get("icon") ?? "") || null,
                }),
              "Saved"
            );
          }}
        >
          <div className="divide-y">
            <Field label="Class name" htmlFor="name">
              <Input id="name" name="name" defaultValue={portal.name} required maxLength={80} />
            </Field>
            <Field label="Description" hint="One or two sentences under the name" htmlFor="description">
              <Textarea id="description" name="description" defaultValue={portal.description ?? ""} rows={3} maxLength={500} />
            </Field>
            <Field label="Emoji" hint="Used when there's no class picture" htmlFor="icon">
              <Input id="icon" name="icon" defaultValue={portal.icon ?? ""} placeholder="Optional" maxLength={8} className="w-24" />
            </Field>
          </div>
          <FormFooter pending={pending} />
        </form>
      </Panel>

      <Panel title="Images" description="Saved as soon as they upload" tone="tone-brand" icon={ImageIcon}>
        <div className="divide-y">
          <Field label="Class picture" hint="Square, shown beside the name. Up to 2 MB.">
            <ImageUpload
              currentUrl={publicAssetUrl(portal.icon_path)}
              pathPrefix={`${portal.id}/icon`}
              onPersist={(path) => setPortalImageAction(portal.id, "icon", path)}
              maxBytes={2 * 1024 * 1024}
              shape="square"
              label="Upload picture"
            />
          </Field>
          <Field label="Cover" hint="Wide banner on the overview. Up to 5 MB.">
            <ImageUpload
              currentUrl={publicAssetUrl(portal.cover_path)}
              pathPrefix={`${portal.id}/cover`}
              onPersist={(path) => setPortalImageAction(portal.id, "cover", path)}
              maxBytes={5 * 1024 * 1024}
              shape="wide"
              label="Upload cover"
            />
          </Field>
        </div>
      </Panel>

      {isOwner ? (
        <Panel title="Access & privacy" description="Who can find, open and join the class" tone="tone-brand" icon={ShieldCheck}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              run(
                () =>
                  updateSettingsAction(portal.id, {
                    visibility: String(fd.get("visibility") ?? portal.visibility),
                    join_mode: String(fd.get("join_mode") ?? portal.join_mode),
                    leaderboard_visibility: String(fd.get("lb_vis") ?? portal.leaderboard_visibility),
                    leaderboard_name_mode: String(fd.get("lb_name") ?? portal.leaderboard_name_mode),
                  }),
                "Access settings saved"
              );
            }}
          >
            <div className="divide-y">
              <Field label="Visibility" hint="Private classes are visible to members only" htmlFor="visibility">
                <Select id="visibility" name="visibility" defaultValue={portal.visibility} className="sm:max-w-xs">
                  <option value="public">Public: anyone with the link</option>
                  <option value="unlisted">Unlisted: link only, not listed</option>
                  <option value="private">Private: members only</option>
                </Select>
              </Field>
              <Field label="Joining" htmlFor="join_mode">
                <Select id="join_mode" name="join_mode" defaultValue={portal.join_mode} className="sm:max-w-xs">
                  <option value="open">Open: anyone can join</option>
                  <option value="code">Needs the class code</option>
                  <option value="invite">Invite links only</option>
                  <option value="disabled">Closed to new members</option>
                </Select>
              </Field>
              <Field label="Leaderboard" hint="Who can see rankings" htmlFor="lb_vis">
                <Select id="lb_vis" name="lb_vis" defaultValue={portal.leaderboard_visibility} className="sm:max-w-xs">
                  <option value="everyone">Everyone</option>
                  <option value="members">Members only</option>
                  <option value="hidden">Hidden</option>
                </Select>
              </Field>
              <Field label="Names on the leaderboard" htmlFor="lb_name">
                <Select id="lb_name" name="lb_name" defaultValue={portal.leaderboard_name_mode} className="sm:max-w-xs">
                  <option value="full">Full name</option>
                  <option value="first_initial">First name and initial</option>
                  <option value="nickname">Nickname</option>
                </Select>
              </Field>
            </div>
            <FormFooter pending={pending} />
          </form>
        </Panel>
      ) : null}

      <Panel title="New badge" description="Unlocked automatically by its rule, or awarded by hand" tone="tone-gold" icon={Award}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            const cfgNum = Number(fd.get("rule_num") ?? 0);
            const rule_config =
              rule === "n_approved" ? { n: cfgNum || 3 } : rule === "xp_milestone" ? { xp: cfgNum || 500 } : {};
            run(
              () =>
                createBadgeAction(portal.id, {
                  name: String(fd.get("name") ?? ""),
                  icon: String(fd.get("icon") ?? "") || undefined,
                  rule_type: rule,
                  rule_config,
                  xp_reward: Number(fd.get("xp_reward") ?? 0),
                }),
              "Badge created",
              () => {
                form.reset();
                setRule("manual");
              }
            );
          }}
        >
          <div className="divide-y">
            <Field label="Name" htmlFor="b-name">
              <Input id="b-name" name="name" required maxLength={80} />
            </Field>
            <Field label="Unlock rule" htmlFor="b-rule">
              <div className="flex flex-wrap gap-2">
                <Select id="b-rule" name="rule_type" value={rule} onChange={(e) => setRule(e.target.value)} className="sm:max-w-xs">
                  <option value="manual">Awarded by a teacher</option>
                  <option value="first_approved">First approved submission</option>
                  <option value="n_approved">A number of approved submissions</option>
                  <option value="xp_milestone">Reaching an XP total</option>
                  <option value="early_bird">Submitting early</option>
                </Select>
                {rule === "n_approved" || rule === "xp_milestone" ? (
                  <Input
                    name="rule_num"
                    type="number"
                    min={1}
                    placeholder={rule === "n_approved" ? "3" : "500"}
                    aria-label={rule === "n_approved" ? "Approved submissions needed" : "XP needed"}
                    className="w-28"
                  />
                ) : null}
              </div>
            </Field>
            <Field label="Bonus XP" hint="Given when the badge unlocks" htmlFor="b-xp">
              <Input id="b-xp" name="xp_reward" type="number" min={0} defaultValue={0} className="w-28" />
            </Field>
            <Field label="Image link" hint="Optional https:// image" htmlFor="b-icon">
              <Input id="b-icon" name="icon" type="url" placeholder="https://…" maxLength={300} />
            </Field>
          </div>
          <FormFooter pending={pending} label="Create badge" />
        </form>
      </Panel>

      {isOwner ? (
        <>
          <Panel title="XP correction" description="Every correction is recorded with its reason" tone="tone-gold" icon={Star}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const fd = new FormData(form);
                const amount = Number(fd.get("amount") ?? 0);
                run(
                  () =>
                    adjustXpAction(portal.id, {
                      user_id: String(fd.get("user_id") ?? ""),
                      amount,
                      event_type: amount < 0 ? "xp_reversal" : "owner_correction",
                      reason: String(fd.get("reason") ?? ""),
                      idempotency_key: crypto.randomUUID(),
                    }),
                  "XP adjusted",
                  () => form.reset()
                );
              }}
            >
              <div className="divide-y">
                <Field label="Member" htmlFor="x-user">
                  <Select id="x-user" name="user_id" defaultValue="" required className="sm:max-w-xs">
                    <option value="" disabled>
                      Choose a member
                    </option>
                    {members
                      .filter((m) => m.status === "active")
                      .map((m) => (
                        <option key={m.user_id} value={m.user_id}>
                          {m.display_name}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field label="Amount" hint="Negative to take XP away" htmlFor="x-amt">
                  <Input id="x-amt" name="amount" type="number" required className="w-28" />
                </Field>
                <Field label="Reason" htmlFor="x-reason">
                  <Input id="x-reason" name="reason" required maxLength={500} />
                </Field>
              </div>
              <FormFooter pending={pending} label="Apply" />
            </form>
          </Panel>

          <Panel
            title="Activity"
            description="Recent changes to the class"
            tone="tone-neutral"
            icon={Clock}
            bodyClassName="p-0"
            actions={
              <Button
                size="xs"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await exportPortalAction(portal.id);
                    if (!res.ok) {
                      toast(res.message, "error");
                      return;
                    }
                    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${portal.slug}-export.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  })
                }
              >
                <Download aria-hidden /> Export data
              </Button>
            }
          >
            {audit.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">No activity yet.</p>
            ) : (
              <ul className="max-h-80 divide-y overflow-y-auto scroll-slim">
                {audit.map((a, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-4 py-2 text-[13px]">
                    <span className="min-w-0 truncate">
                      <span className="font-medium first-letter:uppercase">{a.action.replace(/[._]/g, " ")}</span>
                      {a.actor ? <span className="text-muted-foreground"> · {a.actor}</span> : null}
                    </span>
                    <LocalTime iso={a.created_at} style="date" className="shrink-0 text-[12px] text-muted-foreground" />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <section className="tone-danger overflow-hidden rounded-lg border border-t-[3px] border-danger/40 border-t-tone-fill bg-card">
            <header className="flex items-center gap-2.5 border-b border-danger/30 bg-tone-soft/60 px-4 py-3">
              <ToneIcon icon={AlertTriangle} tone="tone-danger" size="sm" />
              <h2 className="text-sm font-semibold text-tone">Danger zone</h2>
            </header>
            <div className="divide-y divide-danger/20">
              <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">Transfer ownership</p>
                  <p className="text-[12px] text-muted-foreground">You stay in the class as a co-teacher.</p>
                </div>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const id = String(new FormData(e.currentTarget).get("new_owner") ?? "");
                    const m = others.find((o) => o.user_id === id);
                    if (m) setConfirm({ kind: "transfer", userId: m.user_id, name: m.display_name });
                  }}
                >
                  <Select name="new_owner" className="w-48" defaultValue="" required aria-label="New owner">
                    <option value="" disabled>
                      Choose a member
                    </option>
                    {others.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.display_name}
                      </option>
                    ))}
                  </Select>
                  <Button type="submit" size="sm" variant="outline" disabled={pending || others.length === 0}>
                    Transfer
                  </Button>
                </form>
              </div>

              {isDeleted ? (
                <form
                  className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const confirm_slug = String(new FormData(e.currentTarget).get("confirm_slug") ?? "");
                    setReauth(() => () =>
                      run(() => purgePortalAction(portal.id, { confirm_slug }), "Class erased", () => router.push("/me"))
                    );
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">Erase permanently</p>
                    <p className="text-[12px] text-muted-foreground">
                      Type <span className="font-mono text-foreground">{portal.slug}</span> to erase the class and all of
                      its data. This can&apos;t be undone.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Input name="confirm_slug" placeholder={portal.slug} className="w-44" autoComplete="off" aria-label="Class URL" />
                    <Button type="submit" size="sm" variant="danger" disabled={pending}>
                      Erase
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">Delete this class</p>
                    <p className="text-[12px] text-muted-foreground">Students lose access at once. You can restore it afterwards.</p>
                  </div>
                  <Button size="sm" variant="danger" disabled={pending} onClick={() => setConfirm({ kind: "delete" })}>
                    <Trash2 aria-hidden /> Delete class
                  </Button>
                </div>
              )}
            </div>
          </section>
        </>
      ) : null}

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "transfer" ? `Make ${confirm.name} the owner?` : "Delete this class?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "transfer"
                ? "They get full control, including deleting the class. You become a co-teacher and can't undo this yourself. You'll confirm your password next."
                : "Students lose access immediately. The class and its work are kept, and you can restore it from this page."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-danger text-white hover:bg-danger/90"
              onClick={() => {
                const c = confirm;
                if (c?.kind === "transfer") {
                  setReauth(() => () =>
                    run(() => transferOwnershipAction(portal.id, { new_owner_user_id: c.userId }), "Ownership transferred")
                  );
                } else if (c?.kind === "delete") {
                  run(() => softDeletePortalAction(portal.id), "Class deleted");
                }
              }}
            >
              {confirm?.kind === "transfer" ? "Continue" : "Delete class"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ReauthDialog
        open={reauth !== null}
        onClose={() => setReauth(null)}
        onConfirmed={() => {
          const fn = reauth;
          setReauth(null);
          fn?.();
        }}
      />
    </div>
  );
}
