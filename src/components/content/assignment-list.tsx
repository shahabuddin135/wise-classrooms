"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  ClipboardList,
  Eye,
  EyeOff,
  Inbox,
  Lock,
  Pencil,
  RefreshCw,
  Trash2,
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
import { AssignmentStatusPill, StatusPill, type SubmissionDisplayStatus } from "@/components/ui/status-pill";
import { DueCountdown } from "@/components/ui/due-countdown";
import { useOptimisticItems } from "@/hooks/use-optimistic-items";
import {
  deleteAssignmentAction,
  setAssignmentPublishAction,
  setAssignmentStatusAction,
} from "@/lib/actions/assignments";
import { setContentClassAction } from "@/lib/actions/class-content";
import type { AssignmentListItem } from "@/lib/data/assignments";
import { ContentSheet, RowMenu } from "./content-sheet";
import { AssignmentForm, type ClassOption } from "./content-forms";
import { EmptyState } from "@/components/shell/page-header";
import { KindIcon, ToneBadge } from "@/components/ui/tone";
import { Star } from "@/components/icons";
import { KIND_TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";

type Row = AssignmentListItem & { id: string };

function displayStatus(assignmentStatus: string, mine: string | null): SubmissionDisplayStatus {
  if (assignmentStatus === "closed") return "closed";
  if (!mine || mine === "draft") return "not_started";
  return mine as SubmissionDisplayStatus;
}

export function AssignmentList({
  portalId,
  slug,
  items,
  isAdmin,
  classes,
  serverNow,
  emptyHint,
  currentClassId,
}: {
  portalId: string;
  slug: string;
  items: AssignmentListItem[];
  isAdmin: boolean;
  classes: ClassOption[];
  serverNow: number;
  emptyHint?: string;
  /** On a class's own page: don't repeat that class's name on every row. */
  currentClassId?: string;
}) {
  const rows: Row[] = items.map((i) => ({ ...i, id: i.assignment.id }));
  const { items: view, mutate, isPending } = useOptimisticItems(rows);
  const [editing, setEditing] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const classTitle = new Map(classes.map((c) => [c.id, c.title]));

  const patchAssignment = (row: Row, patch: Partial<Row["assignment"]>) => ({
    type: "update" as const,
    id: row.id,
    patch: { assignment: { ...row.assignment, ...patch } } as Partial<Row>,
  });

  if (view.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList />}
        tone={KIND_TONE.assignment}
        title="No assignments yet"
        description={emptyHint ?? (isAdmin ? "Create the first one — students are notified when you publish it." : "Your teacher hasn't set any work yet.")}
      />
    );
  }

  return (
    <>
      <ul className="divide-y overflow-hidden rounded-lg border bg-card">
        {view.map((row) => {
          const a = row.assignment;
          const submitted = !!row.mySubmissionStatus && row.mySubmissionStatus !== "draft";
          const pending = isPending(row.id);
          const cls = a.class_session_id && a.class_session_id !== currentClassId ? classTitle.get(a.class_session_id) : null;
          return (
            <li
              key={row.id}
              className={cn(
                KIND_TONE.assignment,
                "group relative transition-colors hover:bg-tone-soft/40",
                a.status === "draft" && "bg-muted/30",
                pending && "opacity-60"
              )}
            >
              <div className="flex items-start gap-3 px-4 py-3">
                <KindIcon kind="assignment" size="md" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/p/${slug}/a/${a.id}`}
                    className="font-medium outline-none after:absolute after:inset-0 focus-visible:underline"
                  >
                    {a.title}
                  </Link>
                  {a.summary ? <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">{a.summary}</p> : null}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
                    {a.due_at ? <DueCountdown dueAt={a.due_at} serverNow={serverNow} settled={submitted} /> : null}
                    {a.xp_reward > 0 ? (
                      <ToneBadge tone={KIND_TONE.xp} icon={Star}>
                        +{a.xp_reward} XP
                      </ToneBadge>
                    ) : null}
                    {cls ? (
                      <Link
                        href={`/p/${slug}/classes/${a.class_session_id}`}
                        className={cn(
                          KIND_TONE.class,
                          "relative z-10 inline-flex items-center gap-1 rounded-full bg-tone-soft px-2 py-0.5 text-[11px] font-medium text-tone hover:underline"
                        )}
                      >
                        <CalendarClock className="size-3" aria-hidden /> {cls}
                      </Link>
                    ) : null}
                  </div>
                </div>
                <div className="relative z-10 flex shrink-0 items-center gap-1">
                  {isAdmin ? <AssignmentStatusPill status={a.status} /> : <StatusPill status={displayStatus(a.status, row.mySubmissionStatus)} />}
                  {isAdmin ? (
                    <RowMenu label={`Actions for ${a.title}`} disabled={pending}>
                      <DropdownMenuItem onSelect={() => setEditing(row)}>
                        <Pencil aria-hidden /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href={`/p/${slug}/a/${a.id}/review`}>
                          <Inbox aria-hidden /> Review submissions
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {a.status === "draft" ? (
                        <DropdownMenuItem
                          onSelect={() =>
                            mutate(patchAssignment(row, { status: "published" }), () => setAssignmentPublishAction(portalId, a.id, true), {
                              success: "Published — students have been notified.",
                            })
                          }
                        >
                          <Eye aria-hidden /> Publish
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onSelect={() =>
                            mutate(patchAssignment(row, { status: "draft" }), () => setAssignmentPublishAction(portalId, a.id, false))
                          }
                        >
                          <EyeOff aria-hidden /> Unpublish
                        </DropdownMenuItem>
                      )}
                      {a.status === "closed" ? (
                        <DropdownMenuItem
                          onSelect={() =>
                            mutate(patchAssignment(row, { status: "published" }), () => setAssignmentStatusAction(portalId, a.id, "published"))
                          }
                        >
                          <RefreshCw aria-hidden /> Reopen submissions
                        </DropdownMenuItem>
                      ) : a.status === "published" ? (
                        <DropdownMenuItem
                          onSelect={() =>
                            mutate(patchAssignment(row, { status: "closed" }), () => setAssignmentStatusAction(portalId, a.id, "closed"))
                          }
                        >
                          <Lock aria-hidden /> Close submissions
                        </DropdownMenuItem>
                      ) : null}
                      {classes.length > 0 ? (
                        <DropdownMenuSub>
                          <DropdownMenuSubTrigger>
                            <CalendarClock aria-hidden /> Move to class
                          </DropdownMenuSubTrigger>
                          <DropdownMenuSubContent className="scroll-slim max-h-72 w-60 overflow-y-auto">
                            <DropdownMenuLabel className="text-xs text-muted-foreground">Show on a class page</DropdownMenuLabel>
                            <DropdownMenuRadioGroup
                              value={a.class_session_id ?? ""}
                              onValueChange={(value) =>
                                mutate(
                                  patchAssignment(row, { class_session_id: value || null }),
                                  () => setContentClassAction(portalId, { kind: "assignment", id: a.id, class_session_id: value || null })
                                )
                              }
                            >
                              <DropdownMenuRadioItem value="">Whole classroom</DropdownMenuRadioItem>
                              {classes.map((c) => (
                                <DropdownMenuRadioItem key={c.id} value={c.id}>
                                  <span className="truncate">{c.title}</span>
                                </DropdownMenuRadioItem>
                              ))}
                            </DropdownMenuRadioGroup>
                          </DropdownMenuSubContent>
                        </DropdownMenuSub>
                      ) : null}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row)}>
                        <Trash2 aria-hidden /> Delete
                      </DropdownMenuItem>
                    </RowMenu>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <ContentSheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title="Edit assignment">
        {editing ? (
          <AssignmentForm portalId={portalId} item={editing.assignment} classes={classes} onDone={() => setEditing(null)} />
        ) : null}
      </ContentSheet>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.assignment.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Its submissions and feedback are deleted too, and this can&apos;t be undone. XP students already
              earned from it is kept. To only hide it, unpublish it instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (!deleting) return;
                const row = deleting;
                setDeleting(null);
                mutate({ type: "remove", id: row.id }, () => deleteAssignmentAction(portalId, row.id), { success: "Assignment deleted." });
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
