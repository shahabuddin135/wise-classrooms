"use client";

import { useState, useTransition } from "react";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  createAnnouncementAction,
  updateAnnouncementAction,
  createResourceAction,
  updateResourceAction,
  createMediaAction,
  updateMediaAction,
} from "@/lib/actions/content";
import { createAssignmentAction, updateAssignmentAction } from "@/lib/actions/assignments";
import type { Announcement, Resource, MediaItem } from "@/lib/data/content";
import type { Assignment } from "@/lib/data/assignments";
import type { ActionResult } from "@/lib/errors";
import { SUPPORTED_EMBED_SOURCES } from "@/lib/media-embed";
import { createClient } from "@/lib/supabase/client";
import { publicAssetUrl } from "@/lib/storage-url";
import { formatInZone } from "@/lib/datetime";
import { DEFAULT_ALLOWED_EXTS, FILE_KINDS, effectiveExts } from "@/lib/files/kinds";

/**
 * Create/edit forms for classroom content, hosted in slide-over sheets on the
 * pages where that content lives — a teacher edits an assignment on the
 * assignments page, not in a separate admin screen.
 *
 * None of them refresh the router: the server actions revalidate the portal
 * themselves, so the saved data comes back with the action response.
 */

export type ClassOption = { id: string; title: string; starts_at: string };

function useSubmit() {
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const submit = (fn: () => Promise<ActionResult<unknown>>, onDone: () => void) => {
    setFormError(null);
    setFieldErrors({});
    start(async () => {
      const res = await fn();
      if (res.ok) {
        onDone();
        return;
      }
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFormError(res.message);
    });
  };
  return { pending, formError, fieldErrors, submit };
}

function Field({
  id,
  label,
  hint,
  errors,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  errors?: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <FieldError id={`${id}-error`} messages={errors} />
    </div>
  );
}

function ToggleRow({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-md border px-3 py-2.5">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
      </span>
      <Switch name={name} defaultChecked={defaultChecked} />
    </label>
  );
}

/** Which class an item belongs to. "" is portal-wide. */
function ClassField({
  classes,
  defaultValue,
  errors,
}: {
  classes: ClassOption[];
  defaultValue: string | null | undefined;
  errors?: string[];
}) {
  if (classes.length === 0) return null;
  return (
    <Field id="class_session_id" label="Class" hint="Show this on a class page, or leave it for the whole classroom." errors={errors}>
      <Select id="class_session_id" name="class_session_id" defaultValue={defaultValue ?? ""}>
        <option value="">Whole classroom (not tied to a class)</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title} — {formatInZone(c.starts_at, "UTC", "date")}
          </option>
        ))}
      </Select>
    </Field>
  );
}

function classValue(fd: FormData): string | null {
  const v = String(fd.get("class_session_id") ?? "");
  return v || null;
}

function SubmitRow({ pending, editing }: { pending: boolean; editing: boolean }) {
  return (
    <div className="sticky bottom-0 -mx-4 border-t bg-popover px-4 py-3">
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : editing ? "Save changes" : "Create"}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Announcement
// ---------------------------------------------------------------------------
export function AnnouncementForm({ portalId, item, onDone }: { portalId: string; item?: Announcement; onDone: () => void }) {
  const { pending, formError, fieldErrors, submit } = useSubmit();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const data = {
          title: String(fd.get("title") ?? ""),
          body: String(fd.get("body") ?? ""),
          importance: String(fd.get("importance") ?? "normal"),
        };
        submit(
          () =>
            item
              ? updateAnnouncementAction(portalId, item.id, data)
              : createAnnouncementAction(portalId, {
                  ...data,
                  is_pinned: fd.get("pinned") === "on",
                  status: fd.get("publish") === "on" ? "published" : "draft",
                }),
          onDone
        );
      }}
    >
      <FormError message={formError} />
      <Field id="title" label="Title" errors={fieldErrors.title}>
        <Input id="title" name="title" defaultValue={item?.title} required maxLength={140} aria-invalid={!!fieldErrors.title} />
      </Field>
      <Field id="body" label="Message" errors={fieldErrors.body}>
        <Textarea id="body" name="body" defaultValue={item?.body} required rows={6} />
      </Field>
      <Field id="importance" label="Importance">
        <Select id="importance" name="importance" defaultValue={item?.importance ?? "normal"}>
          <option value="normal">Normal</option>
          <option value="important">Important</option>
          <option value="urgent">Urgent</option>
        </Select>
      </Field>
      {!item ? (
        <div className="space-y-2">
          <ToggleRow name="publish" label="Publish now" hint="Everyone in the class is notified." defaultChecked />
          <ToggleRow name="pinned" label="Pin to the top" />
        </div>
      ) : null}
      <SubmitRow pending={pending} editing={!!item} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Assignment
// ---------------------------------------------------------------------------
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

export function AssignmentForm({
  portalId,
  item,
  classes,
  defaultClassId,
  onDone,
}: {
  portalId: string;
  item?: Assignment;
  classes: ClassOption[];
  defaultClassId?: string | null;
  onDone: () => void;
}) {
  const { pending, formError, fieldErrors, submit } = useSubmit();
  const cfg = item?.submission_config;
  const [types, setTypes] = useState<("text" | "url" | "file")[]>(cfg?.types ?? ["text"]);
  // An existing list is shown narrowed to the kinds we still accept.
  const [exts, setExts] = useState<string[]>(cfg ? effectiveExts(cfg.allowed_ext) : [...DEFAULT_ALLOWED_EXTS]);
  const takesFiles = types.includes("file");
  const toggleType = (t: "text" | "url" | "file", on: boolean) =>
    setTypes((prev) => (on ? Array.from(new Set([...prev, t])) : prev.filter((x) => x !== t)));
  const toggleKind = (kindExts: readonly string[], on: boolean) =>
    setExts((prev) => (on ? Array.from(new Set([...prev, ...kindExts])) : prev.filter((e) => !kindExts.includes(e))));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const due = String(fd.get("due") ?? "");
        const maxFiles = Number(fd.get("max_files") ?? cfg?.max_files ?? 3);
        const data = {
          title: String(fd.get("title") ?? ""),
          summary: String(fd.get("summary") ?? "") || undefined,
          instructions: String(fd.get("instructions") ?? "") || undefined,
          due_at: due ? new Date(due).toISOString() : undefined,
          xp_reward: Number(fd.get("xp") ?? 0),
          class_session_id: classValue(fd),
          submission_config: {
            types: types.length ? [...types] : ["text" as const],
            max_files: takesFiles ? Math.max(1, maxFiles) : (cfg?.max_files ?? 3),
            // Never an empty list from this form: empty would mean "every kind".
            allowed_ext: exts.length ? exts : [...DEFAULT_ALLOWED_EXTS],
            max_bytes: cfg?.max_bytes ?? 26214400,
          },
        };
        submit(
          () =>
            item
              ? updateAssignmentAction(portalId, item.id, data)
              : createAssignmentAction(portalId, { ...data, status: fd.get("publish") === "on" ? "published" : "draft" }),
          onDone
        );
      }}
    >
      <FormError message={formError} />
      <Field id="title" label="Title" errors={fieldErrors.title}>
        <Input id="title" name="title" defaultValue={item?.title} required maxLength={160} aria-invalid={!!fieldErrors.title} />
      </Field>
      <Field id="summary" label="Short summary" hint="One line shown in lists.">
        <Input id="summary" name="summary" defaultValue={item?.summary ?? ""} maxLength={300} />
      </Field>
      <Field id="instructions" label="Instructions" hint="Markdown works: ## headings, **bold**, lists, `code`, and ```python code blocks.">
        <Textarea id="instructions" name="instructions" defaultValue={item?.instructions ?? ""} rows={6} />
      </Field>
      <ClassField classes={classes} defaultValue={item?.class_session_id ?? defaultClassId} errors={fieldErrors.class_session_id} />
      <div className="grid grid-cols-2 gap-3">
        <Field id="due" label="Due (optional)" hint="Your local time.">
          <Input id="due" name="due" type="datetime-local" defaultValue={toLocalInput(item?.due_at ?? null)} />
        </Field>
        <Field id="xp" label="XP reward">
          <Input id="xp" name="xp" type="number" min={0} max={10000} defaultValue={item?.xp_reward ?? 40} />
        </Field>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Students can submit</legend>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["text", "Written answer"],
              ["url", "A link"],
              ["file", "Files"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm">
              <input
                type="checkbox"
                checked={types.includes(value)}
                onChange={(e) => toggleType(value, e.target.checked)}
                className="accent-primary"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {takesFiles ? (
        <fieldset className="space-y-2 rounded-md border p-3">
          <legend className="px-1 text-sm font-medium">Accepted files</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {FILE_KINDS.map((kind) => (
              <label key={kind.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={kind.exts.some((x) => exts.includes(x))}
                  onChange={(e) => toggleKind(kind.exts, e.target.checked)}
                  className="accent-primary"
                />
                {kind.label}
              </label>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-1 text-sm">
            <Label htmlFor="max_files" className="font-normal text-muted-foreground">
              Up to
            </Label>
            <Select id="max_files" name="max_files" defaultValue={String(cfg?.max_files && cfg.max_files > 0 ? cfg.max_files : 3)} className="h-8 w-20">
              {[1, 2, 3, 5, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
            <span className="text-muted-foreground">files per submission</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Every file is checked when it&apos;s submitted: documents with macros, scripts or embedded files are refused, and
            documents download rather than open in the browser.
          </p>
        </fieldset>
      ) : null}
      {!item ? <ToggleRow name="publish" label="Publish now" hint="Students are notified straight away." defaultChecked /> : null}
      <SubmitRow pending={pending} editing={!!item} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Resource
// ---------------------------------------------------------------------------
export function ResourceForm({
  portalId,
  item,
  classes,
  defaultClassId,
  onDone,
}: {
  portalId: string;
  item?: Resource;
  classes: ClassOption[];
  defaultClassId?: string | null;
  onDone: () => void;
}) {
  const { pending, formError, fieldErrors, submit } = useSubmit();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const common = {
          title: String(fd.get("title") ?? ""),
          description: String(fd.get("description") ?? "") || undefined,
          category: String(fd.get("category") ?? "") || undefined,
          is_featured: fd.get("featured") === "on",
          class_session_id: classValue(fd),
        };
        submit(
          () =>
            item
              ? updateResourceAction(portalId, item.id, common)
              : createResourceAction(portalId, {
                  ...common,
                  resource_type: String(fd.get("type") ?? "link"),
                  url: String(fd.get("url") ?? ""),
                  status: fd.get("publish") === "on" ? "published" : "draft",
                }),
          onDone
        );
      }}
    >
      <FormError message={formError} />
      <Field id="title" label="Title" errors={fieldErrors.title}>
        <Input id="title" name="title" defaultValue={item?.title} required maxLength={140} />
      </Field>
      {!item ? (
        <>
          <Field id="url" label="Link" errors={fieldErrors.url}>
            <Input id="url" name="url" type="url" inputMode="url" placeholder="https://" required aria-invalid={!!fieldErrors.url} />
          </Field>
          <Field id="type" label="Type">
            <Select id="type" name="type" defaultValue="link">
              {(
                [
                  ["link", "Link"],
                  ["document", "Document"],
                  ["pdf", "PDF"],
                  ["presentation", "Presentation"],
                  ["repo", "Code repository"],
                  ["download", "Download"],
                  ["tool", "Tool"],
                  ["website", "Website"],
                ] as const
              ).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </>
      ) : null}
      <Field id="description" label="Description">
        <Textarea id="description" name="description" defaultValue={item?.description ?? ""} rows={3} />
      </Field>
      <ClassField classes={classes} defaultValue={item?.class_session_id ?? defaultClassId} errors={fieldErrors.class_session_id} />
      <Field id="category" label="Category" hint="Optional — used to group and filter the library.">
        <Input id="category" name="category" defaultValue={item?.category ?? ""} maxLength={60} />
      </Field>
      <div className="space-y-2">
        <ToggleRow name="featured" label="Featured" hint="Highlighted at the top of the library." defaultChecked={item?.is_featured ?? false} />
        {!item ? <ToggleRow name="publish" label="Publish now" defaultChecked /> : null}
      </div>
      <SubmitRow pending={pending} editing={!!item} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Media
// ---------------------------------------------------------------------------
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

export function MediaForm({
  portalId,
  item,
  classes,
  defaultClassId,
  onDone,
}: {
  portalId: string;
  item?: MediaItem;
  classes: ClassOption[];
  defaultClassId?: string | null;
  onDone: () => void;
}) {
  const { pending, formError, fieldErrors, submit } = useSubmit();
  const [sourceKind, setSourceKind] = useState<MediaSourceKind>(() => initialMediaSource(item));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const common = {
          title: String(fd.get("title") ?? ""),
          caption: String(fd.get("caption") ?? "") || undefined,
          category: String(fd.get("category") ?? "") || undefined,
          class_session_id: classValue(fd),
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
              const { error } = await createClient()
                .storage.from("public_assets")
                .upload(uploadedPath, file, { cacheControl: "3600", contentType: file.type, upsert: false });
              if (error) {
                return { ok: false, code: "SERVER_ERROR", message: "The image upload failed. Please try again." };
              }
              storagePath = uploadedPath;
            }
          }

          const data = { ...common, media_type: mediaType, source_url: sourceUrl, storage_path: storagePath };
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
          } else if (result.ok && item?.storage_path && item.storage_path !== storagePath) {
            // The row now points elsewhere; remove the replaced asset (best-effort).
            await createClient().storage.from("public_assets").remove([item.storage_path]);
          }
          return result;
        }, onDone);
      }}
    >
      <FormError message={formError} />
      <Field id="title" label="Title" errors={fieldErrors.title}>
        <Input id="title" name="title" defaultValue={item?.title} required maxLength={140} />
      </Field>
      <Field id="media_source_kind" label="Source">
        <Select id="media_source_kind" value={sourceKind} onChange={(event) => setSourceKind(event.target.value as MediaSourceKind)}>
          <option value="embed">Video, document or link</option>
          <option value="image_url">Image link</option>
          <option value="image_upload">Upload an image</option>
          {item?.media_type === "video_file" ? <option value="video_file">Current uploaded video</option> : null}
        </Select>
      </Field>
      {sourceKind === "embed" || sourceKind === "image_url" ? (
        <Field
          id="source_url"
          label={sourceKind === "embed" ? "Link" : "Image URL"}
          hint={sourceKind === "embed" ? `Works with ${SUPPORTED_EMBED_SOURCES.join(", ")}.` : undefined}
          errors={fieldErrors.source_url}
        >
          <Input
            id="source_url"
            name="source_url"
            type="url"
            inputMode="url"
            placeholder={sourceKind === "embed" ? "https://youtu.be/… or https://drive.google.com/file/d/…" : "https://example.com/image.jpg"}
            defaultValue={item?.source_url ?? ""}
            required
            aria-invalid={!!fieldErrors.source_url}
          />
        </Field>
      ) : sourceKind === "image_upload" ? (
        <Field id="image_file" label={item?.storage_path ? "Replace image (optional)" : "Image"} hint="JPG, PNG, WebP or GIF, up to 5 MB." errors={fieldErrors.image_file}>
          {item?.media_type === "image" && item.storage_path ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={publicAssetUrl(item.storage_path) ?? ""} alt="Current" className="max-h-32 rounded-md border object-cover" />
          ) : null}
          <Input
            id="image_file"
            name="image_file"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            required={!item?.storage_path}
            aria-invalid={!!fieldErrors.image_file}
          />
        </Field>
      ) : null}
      <Field id="caption" label="Caption">
        <Input id="caption" name="caption" defaultValue={item?.caption ?? ""} maxLength={500} />
      </Field>
      <ClassField classes={classes} defaultValue={item?.class_session_id ?? defaultClassId} errors={fieldErrors.class_session_id} />
      <Field id="category" label="Category" hint="Optional — used to group and filter media.">
        <Input id="category" name="category" defaultValue={item?.category ?? ""} maxLength={60} />
      </Field>
      {!item ? <ToggleRow name="publish" label="Publish now" defaultChecked /> : null}
      <SubmitRow pending={pending} editing={!!item} />
    </form>
  );
}
