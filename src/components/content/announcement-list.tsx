"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Megaphone,
  Pencil,
  Pin,
  Trash2,
} from "@/components/icons";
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
import { RelativeTime } from "@/components/ui/local-time";
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { useOptimisticItems } from "@/hooks/use-optimistic-items";
import {
  deleteAnnouncementAction,
  setAnnouncementPinAction,
  setAnnouncementPublishAction,
} from "@/lib/actions/content";
import type { Announcement } from "@/lib/data/content";
import { ContentSheet, RowMenu } from "./content-sheet";
import { AnnouncementForm } from "./content-forms";
import { EmptyState } from "@/components/shell/page-header";
import { cn } from "@/lib/utils";

/** Importance carries an icon and a word, never colour alone. */
const IMPORTANCE = {
  normal: null,
  important: { label: "Important", Icon: Info, className: "bg-info/10 text-info" },
  urgent: { label: "Urgent", Icon: AlertTriangle, className: "bg-warning/10 text-warning" },
} as const;

function AnnouncementBody({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 320 || text.split("\n").length > 5;
  return (
    <div>
      <p className={cn("whitespace-pre-wrap text-[13.5px] leading-relaxed text-foreground/90", !expanded && long && "line-clamp-5")}>
        {text}
      </p>
      {long ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-[13px] font-medium text-primary hover:underline"
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      ) : null}
    </div>
  );
}

export function AnnouncementList({
  portalId,
  items,
  isAdmin,
  compact = false,
}: {
  portalId: string;
  items: Announcement[];
  isAdmin: boolean;
  compact?: boolean;
}) {
  const { items: view, mutate, isPending } = useOptimisticItems(items);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);

  if (view.length === 0) {
    return (
      <EmptyState
        icon={<Megaphone />}
        title="No announcements yet"
        description={isAdmin ? "Post updates, reminders and notices here. Everyone is notified when you publish." : "Updates from your teachers will appear here."}
      />
    );
  }

  return (
    <>
      <ul className={cn("space-y-3", compact && "space-y-0 divide-y")}>
        {view.map((a) => {
          const importance = IMPORTANCE[a.importance as keyof typeof IMPORTANCE] ?? null;
          const pending = isPending(a.id);
          return (
            <li
              key={a.id}
              className={cn(
                compact ? "px-4 py-3" : "rounded-lg border bg-card p-4",
                a.status !== "published" && "border-dashed",
                pending && "opacity-60"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    {a.is_pinned ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                        <Pin className="size-3" aria-hidden /> Pinned
                      </span>
                    ) : null}
                    {importance ? (
                      <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold", importance.className)}>
                        <importance.Icon className="size-3" aria-hidden /> {importance.label}
                      </span>
                    ) : null}
                    {a.status !== "published" ? (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">Draft</span>
                    ) : null}
                    <RelativeTime iso={a.created_at} className="text-[11px] text-muted-foreground" />
                  </div>
                  <h3 className="font-semibold leading-snug">{a.title}</h3>
                  {compact ? (
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{a.body}</p>
                  ) : (
                    <div className="mt-1.5">
                      <AnnouncementBody text={a.body} />
                    </div>
                  )}
                  {a.related_link && !compact ? (
                    <SafeExternalLink href={a.related_link} className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium">
                      Related link <ExternalLink className="size-3.5" aria-hidden />
                    </SafeExternalLink>
                  ) : null}
                </div>
                {isAdmin ? (
                  <RowMenu label={`Actions for ${a.title}`} disabled={pending}>
                    <DropdownMenuItem onSelect={() => setEditing(a)}>
                      <Pencil aria-hidden /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() =>
                        mutate({ type: "update", id: a.id, patch: { is_pinned: !a.is_pinned } }, () =>
                          setAnnouncementPinAction(portalId, a.id, !a.is_pinned)
                        )
                      }
                    >
                      <Pin aria-hidden /> {a.is_pinned ? "Unpin" : "Pin to top"}
                    </DropdownMenuItem>
                    {a.status === "published" ? (
                      <DropdownMenuItem
                        onSelect={() =>
                          mutate({ type: "update", id: a.id, patch: { status: "draft" } }, () =>
                            setAnnouncementPublishAction(portalId, a.id, false)
                          )
                        }
                      >
                        <EyeOff aria-hidden /> Unpublish
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        onSelect={() =>
                          mutate({ type: "update", id: a.id, patch: { status: "published" } }, () =>
                            setAnnouncementPublishAction(portalId, a.id, true), { success: "Published — everyone has been notified." }
                          )
                        }
                      >
                        <Eye aria-hidden /> Publish
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(a)}>
                      <Trash2 aria-hidden /> Delete
                    </DropdownMenuItem>
                  </RowMenu>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <ContentSheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title="Edit announcement">
        {editing ? <AnnouncementForm portalId={portalId} item={editing} onDone={() => setEditing(null)} /> : null}
      </ContentSheet>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>This can&apos;t be undone. To only hide it, unpublish it instead.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (!deleting) return;
                const row = deleting;
                setDeleting(null);
                mutate({ type: "remove", id: row.id }, () => deleteAnnouncementAction(portalId, row.id), { success: "Announcement deleted." });
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
