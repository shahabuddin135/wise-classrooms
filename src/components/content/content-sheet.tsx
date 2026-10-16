"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, MoreHorizontal, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AnnouncementForm, AssignmentForm, MediaForm, ResourceForm, type ClassOption } from "./content-forms";

/**
 * A slide-over panel for creating or editing content without leaving the page.
 * Right-hand sheet on desktop, full-width on phones; the page underneath stays
 * put, so a teacher keeps their place in a long list.
 */
export function ContentSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b px-4 py-3">
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="scroll-slim flex-1 overflow-y-auto px-4 pt-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

export type ContentKind = "announcement" | "assignment" | "resource" | "media";

const NOUN: Record<ContentKind, string> = {
  announcement: "announcement",
  assignment: "assignment",
  resource: "resource",
  media: "media",
};

/** "New assignment" etc.: a button that opens the matching create form. */
export function NewContentButton({
  kind,
  portalId,
  classes = [],
  defaultClassId = null,
  label,
  size = "sm",
  variant = "default",
}: {
  kind: ContentKind;
  portalId: string;
  classes?: ClassOption[];
  defaultClassId?: string | null;
  label?: string;
  size?: "sm" | "default";
  variant?: "default" | "outline" | "tonal";
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const text = label ?? `New ${NOUN[kind]}`;

  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)} data-tour={`new-${kind}`}>
        <Plus aria-hidden /> {text}
      </Button>
      <ContentSheet open={open} onOpenChange={setOpen} title={text}>
        {kind === "announcement" ? <AnnouncementForm portalId={portalId} onDone={close} /> : null}
        {kind === "assignment" ? (
          <AssignmentForm portalId={portalId} classes={classes} defaultClassId={defaultClassId} onDone={close} />
        ) : null}
        {kind === "resource" ? (
          <ResourceForm portalId={portalId} classes={classes} defaultClassId={defaultClassId} onDone={close} />
        ) : null}
        {kind === "media" ? (
          <MediaForm portalId={portalId} classes={classes} defaultClassId={defaultClassId} onDone={close} />
        ) : null}
      </ContentSheet>
    </>
  );
}

/** The "⋯" menu on a row. Stops clicks reaching a row that is itself a link. */
export function RowMenu({ label, children, disabled }: { label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          disabled={disabled}
          className="text-muted-foreground"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52" onClick={(e) => e.stopPropagation()}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One "New" button for teachers that can create any kind of content. */
const CLASS_PAGE = /\/classes\/([0-9a-f-]{36})(?:\/|$)/i;

export function NewContentMenu({
  portalId,
  classes = [],
  defaultClassId = null,
  followRoute = false,
  className,
}: {
  portalId: string;
  classes?: ClassOption[];
  defaultClassId?: string | null;
  /** In the top bar: on a class's page, new things go to that class. */
  followRoute?: boolean;
  className?: string;
}) {
  const pathname = usePathname();
  const routeClassId = followRoute ? (CLASS_PAGE.exec(pathname ?? "")?.[1] ?? null) : null;
  const classId = defaultClassId ?? (routeClassId && classes.some((c) => c.id === routeClassId) ? routeClassId : null);
  const [kind, setKind] = useState<ContentKind | null>(null);
  const close = () => setKind(null);
  const items: { kind: ContentKind; label: string; hint: string }[] = [
    { kind: "assignment", label: "Assignment", hint: "Work students submit" },
    { kind: "announcement", label: "Announcement", hint: "A notice to everyone" },
    { kind: "resource", label: "Resource", hint: "A link, file or tool" },
    { kind: "media", label: "Media", hint: "A video, recording or image" },
  ];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" data-tour="new-content" className={className}>
            <Plus aria-hidden /> New
            <ChevronDown aria-hidden className="-mr-0.5 opacity-80" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {items.map((item) => (
            <DropdownMenuItem key={item.kind} onSelect={() => setKind(item.kind)} className="flex-col items-start gap-0">
              <span className="font-medium">{item.label}</span>
              <span className="text-xs text-muted-foreground">{item.hint}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <ContentSheet open={kind !== null} onOpenChange={(o) => !o && close()} title={kind ? `New ${NOUN[kind]}` : ""}>
        {kind === "announcement" ? <AnnouncementForm portalId={portalId} onDone={close} /> : null}
        {kind === "assignment" ? <AssignmentForm portalId={portalId} classes={classes} defaultClassId={classId} onDone={close} /> : null}
        {kind === "resource" ? <ResourceForm portalId={portalId} classes={classes} defaultClassId={classId} onDone={close} /> : null}
        {kind === "media" ? <MediaForm portalId={portalId} classes={classes} defaultClassId={classId} onDone={close} /> : null}
      </ContentSheet>
    </>
  );
}
