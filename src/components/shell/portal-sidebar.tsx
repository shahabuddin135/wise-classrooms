"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  FolderOpen,
  Home,
  LayoutGrid,
  Megaphone,
  Film,
  Settings2,
  Star,
  Trophy,
  Users,
  Plus,
  type AppIcon,
} from "@/components/icons";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  activeSection,
  portalHref,
  visibleNav,
  type PortalAccess,
  type PortalSectionKey,
} from "@/lib/portal-nav";
import { cn } from "@/lib/utils";

const ICONS: Record<PortalSectionKey, AppIcon> = {
  overview: Home,
  course: BookOpen,
  classes: CalendarClock,
  assignments: ClipboardList,
  announcements: Megaphone,
  resources: FolderOpen,
  media: Film,
  leaderboard: Trophy,
  members: Users,
  settings: Settings2,
};

export type SidebarPortal = {
  slug: string;
  name: string;
  iconUrl: string | null;
  emoji: string | null;
};

export function PortalMark({ portal, className }: { portal: SidebarPortal; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-primary-soft text-primary",
        className
      )}
    >
      {portal.iconUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={portal.iconUrl} alt="" className="size-full object-cover" />
      ) : portal.emoji ? (
        <span className="text-sm leading-none">{portal.emoji}</span>
      ) : (
        <BookOpen className="size-4" />
      )}
    </span>
  );
}

/**
 * The portal's navigation rail.
 *
 * Collapses to icons on desktop (⌘/Ctrl+B, or the rail) and becomes a slide-in
 * sheet on phones. The classroom switcher at the top is there because teachers
 * commonly run several classes; the level summary at the bottom gives students
 * their progress without spending page space on it.
 */
export function PortalSidebar({
  portal,
  access,
  myPortals,
  progress,
  roleLabel,
}: {
  portal: SidebarPortal;
  access: PortalAccess;
  myPortals: SidebarPortal[];
  progress: { level: number; totalXp: number; pct: number } | null;
  roleLabel: string | null;
}) {
  const pathname = usePathname();
  const active = activeSection(pathname, portal.slug);
  const groups = visibleNav(access);
  const { isMobile, setOpenMobile } = useSidebar();
  // Close the mobile sheet once a destination is chosen.
  const onNavigate = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  tooltip={portal.name}
                  className="data-[state=open]:bg-sidebar-accent"
                >
                  <PortalMark portal={portal} className="size-8" />
                  <span className="grid min-w-0 flex-1 text-left leading-tight">
                    <span className="truncate font-semibold">{portal.name}</span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {roleLabel ?? "Visitor"}
                    </span>
                  </span>
                  <ChevronDown className="ml-auto size-4 text-muted-foreground" aria-hidden />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64" side={isMobile ? "bottom" : "right"}>
                <DropdownMenuLabel className="text-xs text-muted-foreground">Your classrooms</DropdownMenuLabel>
                {myPortals.length === 0 ? (
                  <DropdownMenuItem disabled>You haven&apos;t joined any classrooms yet</DropdownMenuItem>
                ) : (
                  myPortals.map((p) => (
                    <DropdownMenuItem key={p.slug} asChild>
                      <Link href={portalHref(p.slug)} onClick={onNavigate} className="gap-2">
                        <PortalMark portal={p} className="size-6" />
                        <span className="truncate">{p.name}</span>
                        {p.slug === portal.slug ? (
                          <span className="ml-auto text-[10px] font-semibold uppercase text-primary">Current</span>
                        ) : null}
                      </Link>
                    </DropdownMenuItem>
                  ))
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/me" onClick={onNavigate} className="gap-2">
                    <LayoutGrid className="size-4" aria-hidden /> All classrooms
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/portals/new" onClick={onNavigate} className="gap-2">
                    <Plus className="size-4" aria-hidden /> Create a classroom
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = ICONS[item.key];
                  const isActive = item.key === active;
                  return (
                    <SidebarMenuItem key={item.key}>
                      <SidebarMenuButton asChild isActive={isActive} tooltip={item.label}>
                        <Link
                          href={portalHref(portal.slug, item.segment)}
                          onClick={onNavigate}
                          aria-current={isActive ? "page" : undefined}
                          data-tour={`nav-${item.key}`}
                        >
                          <Icon aria-hidden />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      {progress ? (
        <SidebarFooter>
          <Link
            href={portalHref(portal.slug, "leaderboard")}
            onClick={onNavigate}
            data-tour="sidebar-progress"
            className="group/progress block rounded-md border bg-card p-2.5 transition-colors hover:bg-sidebar-accent group-data-[collapsible=icon]:hidden"
          >
            <span className="flex items-center justify-between text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Star className="size-3.5 text-g-yellow" aria-hidden /> Level {progress.level}
              </span>
              <span className="tabular text-muted-foreground">{progress.totalXp} XP</span>
            </span>
            <span
              className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="Progress to the next level"
              aria-valuenow={progress.pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span className="block h-full rounded-full bg-primary" style={{ width: `${progress.pct}%` }} />
            </span>
          </Link>
        </SidebarFooter>
      ) : null}
      <SidebarRail />
    </Sidebar>
  );
}
