"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  ExternalLink,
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
import { cn } from "@/lib/utils";

const RESOURCE_ICON: Record<string, AppIcon> = {
  link: Link2,
  website: Link2,
  document: FileText,
  pdf: FileText,
  presentation: FileText,
  repo: Terminal,
  tool: Terminal,
  download: Download,
};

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
        title="Nothing in the library yet"
        description={isAdmin ? "Add links, documents and tools students will come back to." : "Useful links and files from your teachers will appear here."}
      />
    );
  }

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {view.map((r) => {
          const Icon = RESOURCE_ICON[r.resource_type] ?? Link2;
          const href = r.url ?? publicAssetUrl(r.storage_path) ?? "#";
          const pending = isPending(r.id);
          const cls = r.class_session_id ? classTitle.get(r.class_session_id) : null;
          return (
            <li
              key={r.id}
              className={cn(
                "flex flex-col rounded-lg border bg-card p-4 transition-colors hover:border-primary/40",
                r.status !== "published" && "border-dashed",
                pending && "opacity-60"
              )}
            >
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground/70">
                  <Icon className="size-4.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-2 font-medium leading-snug">{r.title}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {r.is_featured ? (
                      <span className="inline-flex items-center gap-1 rounded bg-g-yellow/15 px-1.5 py-0.5 text-[11px] font-semibold text-g-yellow">
                        <Star className="size-3" aria-hidden /> Featured
                      </span>
                    ) : null}
                    {r.category ? <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{r.category}</span> : null}
                    {r.status !== "published" ? (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">Draft</span>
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
                {cls ? (
                  <Link href={`/p/${slug}/classes/${r.class_session_id}`} className="inline-flex min-w-0 items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground hover:underline">
                    <CalendarClock className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{cls}</span>
                  </Link>
                ) : (
                  <span />
                )}
                <SafeExternalLink href={href} className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium">
                  Open <ExternalLink className="size-3.5" aria-hidden />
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
                "flex flex-col overflow-hidden rounded-lg border bg-card",
                m.status !== "published" && "border-dashed",
                pending && "opacity-60"
              )}
            >
              <div className="bg-muted">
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
                    {m.status !== "published" ? <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold">Draft</span> : null}
                    {cls ? (
                      <Link href={`/p/${slug}/classes/${m.class_session_id}`} className="inline-flex min-w-0 items-center gap-1 hover:text-foreground hover:underline">
                        <CalendarClock className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{cls}</span>
                      </Link>
                    ) : m.category ? (
                      <span className="truncate">{m.category}</span>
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
