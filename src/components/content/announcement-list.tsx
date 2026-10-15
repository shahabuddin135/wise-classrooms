"use client";

import { useState } from "react";
import {
  AlertTriangle,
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
import { ToneBadge, ToneIcon } from "@/components/ui/tone";
import { KIND_TONE } from "@/lib/ui/tones";

/**
 * Importance carries an icon and a word, never colour alone. The tone also
 * colours the card's left edge, so an urgent notice is found by scanning the
 * edge of the list rather than reading every title.
 */
const IMPORTANCE = {
  normal: null,
  important: { label: "Important", Icon: Info, tone: "tone-brand" },
  urgent: { label: "Urgent", Icon: AlertTriangle, tone: "tone-danger" },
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
        tone={KIND_TONE.announcement}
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
                importance?.tone ?? KIND_TONE.announcement,
                "border-l-[3px] border-l-tone-fill",
                compact ? "px-4 py-3" : "rounded-lg border bg-card p-4",
                !compact && a.importance === "urgent" && "bg-tone-soft/50",
                a.status !== "published" && "border-dashed",
                pending && "opacity-60"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                {!compact ? (
                  <ToneIcon
                    icon={importance?.Icon ?? Megaphone}
                    tone={importance?.tone ?? KIND_TONE.announcement}
                    size="md"
                    className="mt-0.5 hidden sm:inline-flex"
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    {a.is_pinned ? (
                      <ToneBadge tone={KIND_TONE.announcement} icon={Pin}>
                        Pinned
                      </ToneBadge>
                    ) : null}
                    {importance ? (
                      <ToneBadge tone={importance.tone} icon={importance.Icon} solid={a.importance === "urgent"}>
                        {importance.label}
                      </ToneBadge>
                    ) : null}
                    {a.status !== "published" ? (
                      <ToneBadge tone="tone-neutral" className="border border-dashed border-tone-line">
                        Draft
                      </ToneBadge>
                    ) : null}
                    <RelativeTime iso={a.created_at} className="text-[11px] text-muted-foreground" />
                  </div>
                  <h3 className={cn("font-semibold leading-snug", !compact && "text-[15px]")}>{a.title}</h3>
                  {compact ? (
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{a.body}</p>
                  ) : (
                    <div className="mt-1.5">
                      <AnnouncementBody text={a.body} />
                    </div>
                  )}
                  {a.related_link && !compact ? (
                    <SafeExternalLink
                      href={a.related_link}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-tone-soft px-2.5 py-1 text-[13px] font-medium text-tone hover:underline"
                    >
                      Related link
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
