"use client";

import Link from "next/link";
import { ChevronDown, LayoutGrid, Plus } from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PortalMark, type SidebarPortal } from "@/components/shell/portal-sidebar";
import { portalHref } from "@/lib/portal-nav";
import { cn } from "@/lib/utils";

/**
 * The chevron beside a classroom's name that switches to another classroom:
 * teachers commonly run several, and students may be in more than one.
 */
export function ClassroomSwitcher({
  current,
  mine,
  className,
}: {
  current: string;
  mine: SidebarPortal[];
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Switch classroom"
        className={cn(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-md text-foreground/70 transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-accent",
          className
        )}
      >
        <ChevronDown className="size-5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Your classrooms</DropdownMenuLabel>
        {mine.length === 0 ? (
          <DropdownMenuItem disabled>You haven&apos;t joined any classrooms yet</DropdownMenuItem>
        ) : (
          mine.map((p) => (
            <DropdownMenuItem key={p.slug} asChild>
              <Link href={portalHref(p.slug)} className="gap-2">
                <PortalMark portal={p} className="size-6" />
                <span className="truncate">{p.name}</span>
                {p.slug === current ? (
                  <span className="ml-auto text-[10px] font-semibold uppercase text-primary">Current</span>
                ) : null}
              </Link>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/me" className="gap-2">
            <LayoutGrid className="size-4" aria-hidden /> All classrooms
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/classrooms/new" className="gap-2">
            <Plus className="size-4" aria-hidden /> Create a classroom
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
