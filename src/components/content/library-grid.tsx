"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Pencil,
  Star,
  Trash2,
  FileText,
  Link2,
  Terminal,
  Download,
  type AppIcon,
} from "@/components/icons";
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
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
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { MediaEmbed, MediaSourceLink } from "@/components/ui/media-embed";
import { useOptimisticItems } from "@/hooks/use-optimistic-items";
import { deleteMediaAction, deleteResourceAction, updateMediaAction, updateResourceAction } from "@/lib/actions/content";
import { setContentClassAction } from "@/lib/actions/class-content";
import type { MediaItem, Resource } from "@/lib/data/content";
import { publicAssetUrl } from "@/lib/storage-url";
import { ContentSheet, RowMenu } from "./content-sheet";
import { MediaForm, ResourceForm, type ClassOption } from "./content-forms";
import { EmptyState } from "@/components/shell/page-header";
import { ToneBadge, ToneIcon } from "@/components/ui/tone";
import { KIND_TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";

/**
 * Resources are green as a family; within it, the kind of resource shifts the
 * shade a little, so a repo and a document are told apart at a glance.
 */
const RESOURCE_ICON: Record<string, { icon: AppIcon; tone: string }> = {
  link: { icon: Link2, tone: "tone-neutral" },
  website: { icon: Link2, tone: "tone-neutral" },
  document: { icon: FileText, tone: "tone-neutral" },
  pdf: { icon: FileText, tone: "tone-neutral" },
  presentation: { icon: FileText, tone: "tone-neutral" },
  repo: { icon: Terminal, tone: "tone-neutral" },
  tool: { icon: Terminal, tone: "tone-neutral" },
  download: { icon: Download, tone: "tone-neutral" },
};

/** A class chip, teal wherever it appears. */
function ClassChip({ href, title }: { href: string; title: string }) {
  return (
    <Link
      href={href}
      className={cn(
        KIND_TONE.class,
        "inline-flex min-w-0 items-center gap-1 rounded-full bg-tone-soft px-2 py-0.5 text-[11px] font-medium text-tone hover:underline"
      )}
    >
      <CalendarClock className="size-3 shrink-0" aria-hidden /> <span className="truncate">{title}</span>
    </Link>
  );
}

function ClassMoveMenu({
  classes,
  value,
  onChange,
}: {
  classes: ClassOption[];
  value: string | null;
  onChange: (next: string | null) => void;
}) {
  if (classes.length === 0) return null;
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <CalendarClock aria-hidden /> Move to class
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="scroll-slim max-h-72 w-60 overflow-y-auto">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Show on a class page</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={value ?? ""} onValueChange={(v) => onChange(v || null)}>
          <DropdownMenuRadioItem value="">Whole classroom</DropdownMenuRadioItem>
          {classes.map((c) => (
            <DropdownMenuRadioItem key={c.id} value={c.id}>
              <span className="truncate">{c.title}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

function DeleteDialog({
  title,
  open,
  onCancel,
  onConfirm,
}: {
  title: string | undefined;
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{title}”?</AlertDialogTitle>
          <AlertDialogDescription>This can&apos;t be undone. To only hide it, unpublish it instead.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={onConfirm}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ---------------------------------------------------------------------------
// Resources
// ---------------------------------------------------------------------------
export function ResourceGrid({
  portalId,
  slug,
  items,
  isAdmin,
  classes,
}: {
  portalId: string;
  slug: string;
  items: Resource[];
  isAdmin: boolean;
  classes: ClassOption[];
}) {
  const { items: view, mutate, isPending } = useOptimisticItems(items);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [deleting, setDeleting] = useState<Resource | null>(null);
  const classTitle = new Map(classes.map((c) => [c.id, c.title]));

  if (view.length === 0) {
    return (
      <EmptyState
        icon={<FolderOpen />}
        tone={KIND_TONE.resource}
        title="Nothing in the library yet"
        description={isAdmin ? "Add links, documents and tools students will come back to." : "Useful links and files from your teachers will appear here."}
      />
    );
  }

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {view.map((r) => {
          const kind = RESOURCE_ICON[r.resource_type] ?? RESOURCE_ICON.link!;
          const href = r.url ?? publicAssetUrl(r.storage_path) ?? "#";
          const pending = isPending(r.id);
          const cls = r.class_session_id ? classTitle.get(r.class_session_id) : null;
          return (
            <li
              key={r.id}
              className={cn(
                kind.tone,
                "flex flex-col rounded-lg border bg-card p-4 transition-colors hover:border-tone-line hover:bg-tone-soft/30",
                r.is_featured && "ring-1 ring-primary/30",
                r.status !== "published" && "border-dashed",
                pending && "opacity-60"
              )}
            >
              <div className="flex items-start gap-3">
                <ToneIcon icon={kind.icon} tone={kind.tone} size="lg" />
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-2 font-medium leading-snug">{r.title}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {r.is_featured ? (
                      <ToneBadge tone={KIND_TONE.xp} icon={Star} solid>
                        Featured
                      </ToneBadge>
                    ) : null}
                    {r.category ? <ToneBadge tone={kind.tone}>{r.category}</ToneBadge> : null}
                    {r.status !== "published" ? (
                      <ToneBadge tone="tone-neutral" className="border border-dashed border-tone-line">
                        Draft
                      </ToneBadge>
                    ) : null}
                  </div>
                </div>
                {isAdmin ? (
                  <RowMenu label={`Actions for ${r.title}`} disabled={pending}>
                    <DropdownMenuItem onSelect={() => setEditing(r)}>
                      <Pencil aria-hidden /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() =>
                        mutate({ type: "update", id: r.id, patch: { is_featured: !r.is_featured } }, () =>
                          updateResourceAction(portalId, r.id, { is_featured: !r.is_featured })
                        )
                      }
                    >
                      <Star aria-hidden /> {r.is_featured ? "Unfeature" : "Feature"}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        const status = r.status === "published" ? "draft" : "published";
                        mutate({ type: "update", id: r.id, patch: { status } }, () => updateResourceAction(portalId, r.id, { status }));
                      }}
                    >
                      {r.status === "published" ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                      {r.status === "published" ? "Unpublish" : "Publish"}
                    </DropdownMenuItem>
                    <ClassMoveMenu
                      classes={classes}
                      value={r.class_session_id}
                      onChange={(next) =>
                        mutate({ type: "update", id: r.id, patch: { class_session_id: next } }, () =>
                          setContentClassAction(portalId, { kind: "resource", id: r.id, class_session_id: next })
                        )
                      }
                    />
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(r)}>
                      <Trash2 aria-hidden /> Delete
                    </DropdownMenuItem>
                  </RowMenu>
                ) : null}
              </div>
              {r.description ? <p className="mt-2 line-clamp-3 text-[13px] text-muted-foreground">{r.description}</p> : null}
              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                {cls ? <ClassChip href={`/p/${slug}/classes/${r.class_session_id}`} title={cls} /> : <span />}
                <SafeExternalLink
                  href={href}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-tone-fill px-2.5 py-1 text-[12px] font-semibold text-tone-on-fill hover:opacity-90"
                >
                  Open
                </SafeExternalLink>
              </div>
            </li>
          );
        })}
      </ul>

      <ContentSheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title="Edit resource">
        {editing ? <ResourceForm portalId={portalId} item={editing} classes={classes} onDone={() => setEditing(null)} /> : null}
      </ContentSheet>
      <DeleteDialog
        title={deleting?.title}
        open={!!deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const row = deleting;
          setDeleting(null);
          mutate({ type: "remove", id: row.id }, () => deleteResourceAction(portalId, row.id), { success: "Resource deleted." });
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Media
// ---------------------------------------------------------------------------
export function MediaGrid({
  portalId,
  slug,
  items,
  isAdmin,
  classes,
}: {
  portalId: string;
  slug: string;
  items: MediaItem[];
  isAdmin: boolean;
  classes: ClassOption[];
}) {
  const { items: view, mutate, isPending } = useOptimisticItems(items);
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const [deleting, setDeleting] = useState<MediaItem | null>(null);
  const classTitle = new Map(classes.map((c) => [c.id, c.title]));

  if (view.length === 0) {
    return (
      <EmptyState
        icon={<Film />}
        tone={KIND_TONE.media}
        title="No media yet"
        description={isAdmin ? "Add class recordings, videos and images — YouTube, Google Drive, Slides, Loom and more." : "Class recordings and videos will appear here."}
      />
    );
  }

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {view.map((m) => {
          const src = m.source_url ?? publicAssetUrl(m.storage_path);
          const poster = m.thumbnail_path ? publicAssetUrl(m.thumbnail_path) : null;
          const pending = isPending(m.id);
          const cls = m.class_session_id ? classTitle.get(m.class_session_id) : null;
          return (
            <li
              key={m.id}
              className={cn(
                KIND_TONE.media,
                "flex flex-col overflow-hidden rounded-lg border bg-card transition-colors hover:border-tone-line",
                m.status !== "published" && "border-dashed",
                pending && "opacity-60"
              )}
            >
              <div className="border-b-[3px] border-b-tone-fill bg-muted">
                <MediaEmbed url={src} title={m.title} poster={poster} />
              </div>
              <div className="flex flex-1 flex-col p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 font-medium leading-snug">{m.title}</h3>
                    {m.caption ? <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{m.caption}</p> : null}
                  </div>
                  {isAdmin ? (
                    <RowMenu label={`Actions for ${m.title}`} disabled={pending}>
                      <DropdownMenuItem onSelect={() => setEditing(m)}>
                        <Pencil aria-hidden /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          const status = m.status === "published" ? "draft" : "published";
                          mutate({ type: "update", id: m.id, patch: { status } }, () => updateMediaAction(portalId, m.id, { status }));
                        }}
                      >
                        {m.status === "published" ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                        {m.status === "published" ? "Unpublish" : "Publish"}
                      </DropdownMenuItem>
                      <ClassMoveMenu
                        classes={classes}
                        value={m.class_session_id}
                        onChange={(next) =>
                          mutate({ type: "update", id: m.id, patch: { class_session_id: next } }, () =>
                            setContentClassAction(portalId, { kind: "media", id: m.id, class_session_id: next })
                          )
                        }
                      />
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(m)}>
                        <Trash2 aria-hidden /> Delete
                      </DropdownMenuItem>
                    </RowMenu>
                  ) : null}
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2 text-[12px]">
                  <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                    {m.status !== "published" ? (
                      <ToneBadge tone="tone-neutral" className="border border-dashed border-tone-line">
                        Draft
                      </ToneBadge>
                    ) : null}
                    {cls ? (
                      <ClassChip href={`/p/${slug}/classes/${m.class_session_id}`} title={cls} />
                    ) : m.category ? (
                      <ToneBadge tone={KIND_TONE.media}>{m.category}</ToneBadge>
                    ) : null}
                  </span>
                  {src ? <MediaSourceLink url={src} className="text-[12px]" /> : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <ContentSheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title="Edit media">
        {editing ? <MediaForm portalId={portalId} item={editing} classes={classes} onDone={() => setEditing(null)} /> : null}
      </ContentSheet>
      <DeleteDialog
        title={deleting?.title}
        open={!!deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const row = deleting;
          setDeleting(null);
          mutate({ type: "remove", id: row.id }, () => deleteMediaAction(portalId, row.id), { success: "Media deleted." });
        }}
      />
    </>
  );
}
