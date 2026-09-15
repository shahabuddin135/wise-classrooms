"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Chip } from "@/components/ui/chip";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import Link from "next/link";
import { Plus, Trash2, Pencil, ChevronUp, ChevronDown } from "@/components/icons";
import {
  createAnnouncementAction,
  updateAnnouncementAction,
  setAnnouncementPublishAction,
  setAnnouncementPinAction,
  deleteAnnouncementAction,
  createResourceAction,
  updateResourceAction,
  reorderResourcesAction,
  deleteResourceAction,
  createMediaAction,
  updateMediaAction,
  reorderMediaAction,
  deleteMediaAction,
} from "@/lib/actions/content";
import {
  createAssignmentAction,
  updateAssignmentAction,
  setAssignmentPublishAction,
  setAssignmentStatusAction,
  deleteAssignmentAction,
} from "@/lib/actions/assignments";
import type { Announcement, Resource, MediaItem } from "@/lib/data/content";
import type { Assignment } from "@/lib/data/assignments";
import type { ActionResult } from "@/lib/errors";
import { SUPPORTED_EMBED_SOURCES } from "@/lib/media-embed";
import { createClient } from "@/lib/supabase/client";
import { publicAssetUrl } from "@/lib/storage-url";

type Tab = "announcements" | "assignments" | "resources" | "media";
const TABS: { id: Tab; label: string }[] = [
  { id: "announcements", label: "Announcements" },
  { id: "assignments", label: "Assignments" },
  { id: "resources", label: "Resources" },
  { id: "media", label: "Media" },
];

function StatusChip({ status }: { status: string }) {
  const tone = status === "published" ? "success" : status === "archived" ? "neutral" : "warning";
  return <Chip tone={tone as "success" | "neutral" | "warning"} className="capitalize">{status}</Chip>;
}

/** A row action button that runs a server action then refreshes. */
function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) router.refresh();
      else toast(res.message, "error");
    });
  return { pending, run };
}

export function ManageBoard({
  portalId,
  slug,
  announcements,
  assignments,
  resources,
  media,
}: {
  portalId: string;
  slug: string;
  announcements: Announcement[];
  assignments: Assignment[];
  resources: Resource[];
  media: MediaItem[];
}) {
  const [tab, setTab] = useState<Tab>("announcements");
  const [dialog, setDialog] = useState<Tab | null>(null);
  const [editing, setEditing] = useState<
    | { type: "announcements"; item: Announcement }
    | { type: "assignments"; item: Assignment }
    | { type: "resources"; item: Resource }
    | { type: "media"; item: MediaItem }
    | null
  >(null);
  const { pending, run } = useRun();

  // Reorder helper: move an item within an ordered list and persist.
  function move<T extends { id: string }>(
    list: T[],
    index: number,
    dir: -1 | 1,
    action: (ids: string[]) => Promise<ActionResult<unknown>>
  ) {
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const ids = list.map((x) => x.id);
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    run(() => action(ids));
  }

  return (
    <div>
      {/* Tabs */}
      <div role="tablist" className="mb-5 flex flex-wrap gap-1 rounded-full bg-muted p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              tab === t.id ? "bg-card text-foreground shadow-elev1" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex justify-end">
        <Button id="tour-add" size="sm" onClick={() => setDialog(tab)}>
          <Plus className="h-4 w-4" /> Add {TABS.find((t) => t.id === tab)!.label.replace(/s$/, "")}
        </Button>
      </div>

      {/* Lists */}
      {tab === "announcements" && (
        <List empty="No announcements yet.">
          {announcements.map((a) => (
            <Row key={a.id} title={a.title} status={a.status} pending={pending}
              actions={
                <>
                  <IconBtn label="Edit" onClick={() => setEditing({ type: "announcements", item: a })}><Pencil className="h-4 w-4" /></IconBtn>
                  <Button size="sm" variant="ghost"
                    onClick={() => run(() => setAnnouncementPinAction(portalId, a.id, !a.is_pinned))}>
                    {a.is_pinned ? "Unpin" : "Pin"}
                  </Button>
                  <Button size="sm" variant="ghost"
                    onClick={() => run(() => setAnnouncementPublishAction(portalId, a.id, a.status !== "published"))}>
                    {a.status === "published" ? "Unpublish" : "Publish"}
                  </Button>
                  <DeleteButton onDelete={() => run(() => deleteAnnouncementAction(portalId, a.id))} pending={pending} />
                </>
              }
            />
          ))}
        </List>
      )}

      {tab === "assignments" && (
        <List empty="No assignments yet.">
          {assignments.map((a) => (
            <Row key={a.id} title={a.title} status={a.status} subtitle={a.xp_reward ? `+${a.xp_reward} XP` : undefined} pending={pending}
              actions={
                <>
                  <IconBtn label="Edit" onClick={() => setEditing({ type: "assignments", item: a })}><Pencil className="h-4 w-4" /></IconBtn>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/p/${slug}/a/${a.id}/review`}>Review</Link>
                  </Button>
                  <Button size="sm" variant="ghost"
                    onClick={() => run(() => setAssignmentPublishAction(portalId, a.id, a.status !== "published"))}>
                    {a.status === "published" ? "Unpublish" : "Publish"}
                  </Button>
                  <Button size="sm" variant="ghost"
                    onClick={() => run(() => setAssignmentStatusAction(portalId, a.id, a.status === "closed" ? "published" : "closed"))}>
                    {a.status === "closed" ? "Reopen" : "Close"}
                  </Button>
                  <DeleteButton onDelete={() => run(() => deleteAssignmentAction(portalId, a.id))} pending={pending} />
                </>
              }
            />
          ))}
        </List>
      )}

      {tab === "resources" && (
        <List empty="No resources yet.">
          {resources.map((r, i) => (
            <Row key={r.id} title={r.title} status={r.status} subtitle={r.resource_type} pending={pending}
              actions={
                <>
                  <Reorder canUp={i > 0} canDown={i < resources.length - 1} disabled={pending}
                    onUp={() => move(resources, i, -1, (ids) => reorderResourcesAction(portalId, { ordered_ids: ids }))}
                    onDown={() => move(resources, i, 1, (ids) => reorderResourcesAction(portalId, { ordered_ids: ids }))} />
                  <IconBtn label="Edit" onClick={() => setEditing({ type: "resources", item: r })}><Pencil className="h-4 w-4" /></IconBtn>
                  <Button size="sm" variant="ghost"
                    onClick={() => run(() => updateResourceAction(portalId, r.id, { status: r.status === "published" ? "draft" : "published" }))}>
                    {r.status === "published" ? "Unpublish" : "Publish"}
                  </Button>
                  <DeleteButton onDelete={() => run(() => deleteResourceAction(portalId, r.id))} pending={pending} />
                </>
              }
            />
          ))}
        </List>
      )}

      {tab === "media" && (
        <List empty="No media yet.">
          {media.map((m, i) => (
            <Row key={m.id} title={m.title} status={m.status} subtitle={m.media_type} pending={pending}
              actions={
                <>
                  <Reorder canUp={i > 0} canDown={i < media.length - 1} disabled={pending}
                    onUp={() => move(media, i, -1, (ids) => reorderMediaAction(portalId, { ordered_ids: ids }))}
                    onDown={() => move(media, i, 1, (ids) => reorderMediaAction(portalId, { ordered_ids: ids }))} />
                  <IconBtn label="Edit" onClick={() => setEditing({ type: "media", item: m })}><Pencil className="h-4 w-4" /></IconBtn>
                  <Button size="sm" variant="ghost"
                    onClick={() => run(() => updateMediaAction(portalId, m.id, { status: m.status === "published" ? "draft" : "published" }))}>
                    {m.status === "published" ? "Unpublish" : "Publish"}
                  </Button>
                  <DeleteButton onDelete={() => run(() => deleteMediaAction(portalId, m.id))} pending={pending} />
                </>
              }
            />
          ))}
        </List>
      )}

      {/* Create dialogs */}
      <Dialog open={dialog === "announcements"} onClose={() => setDialog(null)} title="New announcement">
        <AnnouncementForm portalId={portalId} onDone={() => setDialog(null)} />
      </Dialog>
      <Dialog open={dialog === "assignments"} onClose={() => setDialog(null)} title="New assignment">
        <AssignmentForm portalId={portalId} onDone={() => setDialog(null)} />
      </Dialog>
      <Dialog open={dialog === "resources"} onClose={() => setDialog(null)} title="New resource">
        <ResourceForm portalId={portalId} onDone={() => setDialog(null)} />
      </Dialog>
      <Dialog open={dialog === "media"} onClose={() => setDialog(null)} title="New media">
        <MediaForm portalId={portalId} onDone={() => setDialog(null)} />
      </Dialog>

      {/* Edit dialogs */}
      <Dialog open={editing?.type === "announcements"} onClose={() => setEditing(null)} title="Edit announcement">
        {editing?.type === "announcements" ? (
          <AnnouncementForm portalId={portalId} item={editing.item} onDone={() => setEditing(null)} />
        ) : null}
      </Dialog>
      <Dialog open={editing?.type === "assignments"} onClose={() => setEditing(null)} title="Edit assignment">
        {editing?.type === "assignments" ? (
          <AssignmentForm portalId={portalId} item={editing.item} onDone={() => setEditing(null)} />
        ) : null}
      </Dialog>
      <Dialog open={editing?.type === "resources"} onClose={() => setEditing(null)} title="Edit resource">
        {editing?.type === "resources" ? (
          <ResourceForm portalId={portalId} item={editing.item} onDone={() => setEditing(null)} />
        ) : null}
      </Dialog>
      <Dialog open={editing?.type === "media"} onClose={() => setEditing(null)} title="Edit media">
        {editing?.type === "media" ? (
          <MediaForm portalId={portalId} item={editing.item} onDone={() => setEditing(null)} />
        ) : null}
      </Dialog>

    </div>
  );
}

/* ---------- shared list bits ---------- */
function List({ empty, children }: { empty: string; children: React.ReactNode }) {
  const items = Array.isArray(children) ? children : [children];
  const isEmpty = items.filter(Boolean).length === 0;
  if (isEmpty)
    return (
      <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );
  return <ul className="space-y-2">{children}</ul>;
}

function Row({
  title, status, subtitle, actions,
}: {
  title: string; status: string; subtitle?: string; actions: React.ReactNode; pending: boolean;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-card px-4 py-3">
      <div className="min-w-0 flex-1 basis-40">
        <p className="truncate font-medium">{title}</p>
        {subtitle ? <p className="text-xs capitalize text-muted-foreground">{subtitle}</p> : null}
      </div>
      <StatusChip status={status} />
      <div className="flex flex-wrap items-center justify-end gap-0.5">{actions}</div>
    </li>
  );
}

function DeleteButton({ onDelete, pending }: { onDelete: () => void; pending: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" disabled={pending} aria-label="Delete"
        className="text-danger hover:bg-danger/10" onClick={() => setOpen(true)}>
        <Trash2 className="h-4 w-4" />
        <span className="sr-only">Delete</span>
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete this item?">
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">This can&apos;t be undone.</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" variant="ghost" disabled={pending}
              className="bg-danger text-danger-foreground shadow-elev1 hover:brightness-105"
              onClick={() => { onDelete(); setOpen(false); }}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button size="sm" variant="ghost" aria-label={label} onClick={onClick}>
      {children}
    </Button>
  );
}

function Reorder({
  canUp, canDown, disabled, onUp, onDown,
}: {
  canUp: boolean; canDown: boolean; disabled: boolean; onUp: () => void; onDown: () => void;
}) {
  const cls = "rounded-md p-1 text-muted-foreground hover:bg-muted disabled:opacity-30";
  return (
    <span className="mr-1 flex flex-col">
      <button type="button" aria-label="Move up" disabled={!canUp || disabled} onClick={onUp} className={cls}>
        <ChevronUp className="h-3.5 w-3.5" />
      </button>
      <button type="button" aria-label="Move down" disabled={!canDown || disabled} onClick={onDown} className={cls}>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

/* ---------- create forms ---------- */
function useCreate() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const submit = (fn: () => Promise<ActionResult<unknown>>, onDone: () => void) => {
    setFormError(null); setFieldErrors({});
    start(async () => {
      const res = await fn();
      if (res.ok) { onDone(); router.refresh(); return; }
      if (res.code === "VALIDATION_ERROR" && res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFormError(res.message);
    });
  };
  return { pending, formError, fieldErrors, submit };
}

function AnnouncementForm({ portalId, item, onDone }: { portalId: string; item?: Announcement; onDone: () => void }) {
  const { pending, formError, fieldErrors, submit } = useCreate();
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const data = {
        title: String(fd.get("title") ?? ""),
        body: String(fd.get("body") ?? ""),
        importance: String(fd.get("importance") ?? "normal"),
      };
      submit(() => item
        ? updateAnnouncementAction(portalId, item.id, data)
        : createAnnouncementAction(portalId, { ...data, is_pinned: fd.get("pinned") === "on", status: fd.get("publish") === "on" ? "published" : "draft" }),
        onDone);
    }}>
      <FormError message={formError} />
      <div><Label htmlFor="title">Title</Label><Input id="title" name="title" defaultValue={item?.title} required aria-invalid={!!fieldErrors.title} /><FieldError id="e" messages={fieldErrors.title} /></div>
      <div><Label htmlFor="body">Message</Label><Textarea id="body" name="body" defaultValue={item?.body} required /><FieldError id="e2" messages={fieldErrors.body} /></div>
      <div><Label htmlFor="importance">Importance</Label>
        <Select id="importance" name="importance" defaultValue={item?.importance ?? "normal"}>
          <option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option>
        </Select>
      </div>
      {!item ? (
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="pinned" /> Pin to top</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="publish" defaultChecked /> Publish now</label>
        </div>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Saving…" : item ? "Save changes" : "Create"}</Button>
    </form>
  );
}

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

function AssignmentForm({ portalId, item, onDone }: { portalId: string; item?: Assignment; onDone: () => void }) {
  const { pending, formError, fieldErrors, submit } = useCreate();
  const cfgTypes = item?.submission_config?.types ?? ["text"];
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const types = ["text", "url", "file"].filter((t) => fd.get(`type_${t}`) === "on");
      const due = String(fd.get("due") ?? "");
      const data = {
        title: String(fd.get("title") ?? ""),
        summary: String(fd.get("summary") ?? "") || undefined,
        instructions: String(fd.get("instructions") ?? "") || undefined,
        due_at: due ? new Date(due).toISOString() : undefined,
        xp_reward: Number(fd.get("xp") ?? 0),
        submission_config: { types: (types.length ? types : ["text"]) as ("text" | "url" | "file")[], max_files: 3, allowed_ext: ["pdf", "png", "jpg", "jpeg", "zip"], max_bytes: 26214400 },
      };
      submit(() => item
        ? updateAssignmentAction(portalId, item.id, data)
        : createAssignmentAction(portalId, { ...data, status: fd.get("publish") === "on" ? "published" : "draft" }),
        onDone);
    }}>
      <FormError message={formError} />
      <div><Label htmlFor="title">Title</Label><Input id="title" name="title" defaultValue={item?.title} required aria-invalid={!!fieldErrors.title} /><FieldError id="e" messages={fieldErrors.title} /></div>
      <div><Label htmlFor="summary">Short summary</Label><Input id="summary" name="summary" defaultValue={item?.summary ?? ""} /></div>
      <div><Label htmlFor="instructions">Instructions</Label><Textarea id="instructions" name="instructions" defaultValue={item?.instructions ?? ""} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="due">Due (optional)</Label><Input id="due" name="due" type="datetime-local" defaultValue={toLocalInput(item?.due_at ?? null)} /></div>
        <div><Label htmlFor="xp">XP reward</Label><Input id="xp" name="xp" type="number" min={0} defaultValue={item?.xp_reward ?? 40} /></div>
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Students can submit</legend>
        <div className="mt-1 flex gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="type_text" defaultChecked={cfgTypes.includes("text")} /> Text</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="type_url" defaultChecked={cfgTypes.includes("url")} /> Link</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="type_file" defaultChecked={cfgTypes.includes("file")} /> Files</label>
        </div>
      </fieldset>
      {!item ? (
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" defaultChecked /> Publish now</label>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Saving…" : item ? "Save changes" : "Create"}</Button>
    </form>
  );
}

function ResourceForm({ portalId, item, onDone }: { portalId: string; item?: Resource; onDone: () => void }) {
  const { pending, formError, fieldErrors, submit } = useCreate();
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const common = {
        title: String(fd.get("title") ?? ""),
        description: String(fd.get("description") ?? "") || undefined,
        category: String(fd.get("category") ?? "") || undefined,
        is_featured: fd.get("featured") === "on",
      };
      submit(() => item
        ? updateResourceAction(portalId, item.id, common)
        : createResourceAction(portalId, { ...common, resource_type: String(fd.get("type") ?? "link"), url: String(fd.get("url") ?? ""), status: fd.get("publish") === "on" ? "published" : "draft" }),
        onDone);
    }}>
      <FormError message={formError} />
      <div><Label htmlFor="title">Title</Label><Input id="title" name="title" defaultValue={item?.title} required /></div>
      {!item ? (
        <>
          <div><Label htmlFor="url">Link (https://…)</Label><Input id="url" name="url" type="url" required aria-invalid={!!fieldErrors.url} /><FieldError id="e" messages={fieldErrors.url} /></div>
          <div><Label htmlFor="type">Type</Label>
            <Select id="type" name="type" defaultValue="link">
              {["link","document","pdf","presentation","repo","download","tool","website"].map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </div>
        </>
      ) : null}
      <div><Label htmlFor="description">Description</Label><Textarea id="description" name="description" defaultValue={item?.description ?? ""} /></div>
      <div><Label htmlFor="category">Category</Label><Input id="category" name="category" defaultValue={item?.category ?? ""} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" defaultChecked={item?.is_featured ?? false} /> Featured</label>
      {!item ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" defaultChecked /> Publish now</label> : null}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Saving…" : item ? "Save changes" : "Create"}</Button>
    </form>
  );
}

type MediaSourceKind = "embed" | "image_url" | "image_upload" | "video_file";

const MAX_MEDIA_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function initialMediaSource(item?: MediaItem): MediaSourceKind {
  if (item?.media_type === "embed") return "embed";
  if (item?.media_type === "video_file") return "video_file";
  return item?.source_url ? "image_url" : "image_upload";
}

function MediaForm({ portalId, item, onDone }: { portalId: string; item?: MediaItem; onDone: () => void }) {
  const { pending, formError, fieldErrors, submit } = useCreate();
  const [sourceKind, setSourceKind] = useState<MediaSourceKind>(() => initialMediaSource(item));

  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const common = {
        title: String(fd.get("title") ?? ""),
        caption: String(fd.get("caption") ?? "") || undefined,
        category: String(fd.get("category") ?? "") || undefined,
      };

      submit(async (): Promise<ActionResult<unknown>> => {
        let uploadedPath: string | null = null;
        let mediaType: "image" | "video_file" | "embed";
        let sourceUrl: string | null = null;
        let storagePath: string | null = null;

        if (sourceKind === "embed") {
          mediaType = "embed";
          sourceUrl = String(fd.get("source_url") ?? "");
        } else if (sourceKind === "image_url") {
          mediaType = "image";
          sourceUrl = String(fd.get("source_url") ?? "");
        } else if (sourceKind === "video_file") {
          mediaType = "video_file";
          storagePath = item?.storage_path ?? null;
        } else {
          mediaType = "image";
          const selected = fd.get("image_file");
          const file = selected instanceof File && selected.size > 0 ? selected : null;

          if (!file && item?.media_type === "image" && item.storage_path) {
            storagePath = item.storage_path;
          } else if (!file) {
            return {
              ok: false,
              code: "VALIDATION_ERROR",
              message: "Choose an image to upload.",
              fieldErrors: { image_file: ["Choose a JPG, PNG, WebP, or GIF image."] },
            };
          } else {
            const ext = IMAGE_TYPES[file.type];
            if (!ext) {
              return {
                ok: false,
                code: "VALIDATION_ERROR",
                message: "Choose a JPG, PNG, WebP, or GIF image.",
                fieldErrors: { image_file: ["This image format isn't supported."] },
              };
            }
            if (file.size > MAX_MEDIA_IMAGE_BYTES) {
              return {
                ok: false,
                code: "VALIDATION_ERROR",
                message: "Image must be 5 MB or smaller.",
                fieldErrors: { image_file: ["Maximum file size is 5 MB."] },
              };
            }

            uploadedPath = `${portalId}/media/${crypto.randomUUID()}.${ext}`;
            const supabase = createClient();
            const { error } = await supabase.storage
              .from("public_assets")
              .upload(uploadedPath, file, {
                cacheControl: "3600",
                contentType: file.type,
                upsert: false,
              });
            if (error) {
              return {
                ok: false,
                code: "SERVER_ERROR",
                message: "The image upload failed. Please try again.",
              };
            }
            storagePath = uploadedPath;
          }
        }

        const data = {
          ...common,
          media_type: mediaType,
          source_url: sourceUrl,
          storage_path: storagePath,
        };
        const result = item
          ? await updateMediaAction(portalId, item.id, data)
          : await createMediaAction(portalId, {
              ...data,
              source_url: sourceUrl ?? undefined,
              storage_path: storagePath ?? undefined,
              status: fd.get("publish") === "on" ? "published" : "draft",
            });

        if (!result.ok && uploadedPath) {
          await createClient().storage.from("public_assets").remove([uploadedPath]);
        } else if (
          result.ok &&
          item?.storage_path &&
          item.storage_path !== storagePath
        ) {
          // The database now points elsewhere, so remove the replaced public
          // asset. Failure is non-fatal: the media item itself was saved.
          await createClient().storage.from("public_assets").remove([item.storage_path]);
        }
        return result;
      }, onDone);
    }}>
      <FormError message={formError} />
      <p className="text-sm text-muted-foreground">
        Paste a link from YouTube, Google Drive, Slides, Vimeo, Loom and more — or upload an
        image from your device.
      </p>
      <div><Label htmlFor="title">Title</Label><Input id="title" name="title" defaultValue={item?.title} required /></div>
      <div>
        <Label htmlFor="media_source_kind">Media source</Label>
        <Select
          id="media_source_kind"
          value={sourceKind}
          onChange={(event) => setSourceKind(event.target.value as MediaSourceKind)}
        >
          <option value="embed">Video, document or link</option>
          <option value="image_url">Image link</option>
          <option value="image_upload">Upload image</option>
          {item?.media_type === "video_file" ? <option value="video_file">Current uploaded video</option> : null}
        </Select>
      </div>
      {sourceKind === "embed" || sourceKind === "image_url" ? (
        <div>
          <Label htmlFor="source_url">
            {sourceKind === "embed" ? "Link to embed" : "Direct image URL"}
          </Label>
          <Input
            id="source_url"
            name="source_url"
            type="url"
            placeholder={
              sourceKind === "embed"
                ? "https://youtu.be/… or https://drive.google.com/file/d/…"
                : "https://example.com/image.jpg"
            }
            defaultValue={item?.source_url ?? ""}
            required
            aria-invalid={!!fieldErrors.source_url}
            aria-describedby="media-source-error"
          />
          {sourceKind === "embed" ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Works with: {SUPPORTED_EMBED_SOURCES.join(", ")}.
            </p>
          ) : null}
          <FieldError id="media-source-error" messages={fieldErrors.source_url} />
        </div>
      ) : sourceKind === "image_upload" ? (
        <div className="space-y-2">
          {item?.media_type === "image" && item.storage_path ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={publicAssetUrl(item.storage_path) ?? ""}
              alt="Current media"
              className="max-h-36 rounded-lg border object-cover"
            />
          ) : null}
          <Label htmlFor="image_file">
            {item?.storage_path ? "Replace image (optional)" : "Image file"}
          </Label>
          <Input
            id="image_file"
            name="image_file"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            required={!item?.storage_path}
            aria-invalid={!!fieldErrors.image_file}
            aria-describedby="media-image-help media-image-error"
          />
          <p id="media-image-help" className="text-xs text-muted-foreground">
            JPG, PNG, WebP, or GIF, up to 5 MB.
          </p>
          <FieldError id="media-image-error" messages={fieldErrors.image_file} />
        </div>
      ) : null}
      <div><Label htmlFor="caption">Caption</Label><Input id="caption" name="caption" defaultValue={item?.caption ?? ""} /></div>
      <div><Label htmlFor="category">Category</Label><Input id="category" name="category" defaultValue={item?.category ?? ""} /></div>
      {!item ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" defaultChecked /> Publish now</label> : null}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Saving…" : item ? "Save changes" : "Create"}</Button>
    </form>
  );
}
